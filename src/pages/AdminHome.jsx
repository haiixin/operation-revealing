import { useCallback, useEffect, useRef, useState } from 'react'
import { DotsThreeVertical } from '@phosphor-icons/react'
import { Button } from '../components/ui.jsx'
import { adminSupabase } from '../lib/supabase.js'
import { CHECKPOINTS, FINAL_DESTINATION } from '../config/checkpoints.js'

const TABLES = ['players', 'player_progress', 'big_guesses', 'game_events']
const STATUS_LABEL = { locked: 'Locked', available: 'Available', in_progress: 'In progress', completed: 'Completed', skipped: 'Skipped' }
const GAME_LABEL = { not_started: 'Not started', active: 'Active', ready_for_reveal: 'Ready for the reveal', finished: 'Finished' }
const SEGMENT = { locked: 'bg-ink-700', available: 'bg-blood/50', in_progress: 'bg-blood', completed: 'bg-bone', skipped: 'bg-fog/40' }
const FINAL_SEGMENT = { ready_for_reveal: SEGMENT.in_progress, finished: SEGMENT.completed }
const FINAL_LABEL = { ready_for_reveal: 'Open: waiting for the reveal', finished: 'Revealed' }
// One plain sentence per logged event; unknown types fall back to the raw name.
function describe({ event_type: type, details, checkpoint }) {
  const stop = checkpoint ? cpName(checkpoint.sequence_order) : 'a checkpoint'
  switch (type) {
    case 'checkpoint_scanned': return `The player scanned the tag at ${stop} and started its challenge.`
    case 'challenge_completed': return `The player completed the challenge at ${stop}.`
    case 'answer_rejected': return `The player gave a wrong answer at ${stop}.`
    case 'guess_submitted': return `The player submitted ${details?.count ?? 'their'} ranked guesses for who their Big is.`
    case 'admin_override': {
      const did = { unlock: `unlocked ${stop} for the player, skipping the tag scan${details?.skipped ? ` and skipping ${details?.skipped} earlier stop${details?.skipped > 1 ? 's' : ''}` : ''}`, reset: `reset ${stop} and everything after it`, finish: 'marked the game finished' }[details?.action]
      return `An admin ${did ?? 'made a manual change'}.`
    }
    default: return type
  }
}
const cpName = (order) => CHECKPOINTS.find((c) => c.id === order)?.name ?? `Checkpoint ${order}`
const time = (t) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '—')

// Loads everything the dashboard shows and reloads it whenever any of the tables changes (Supabase Realtime).
// shortcut: refetches all four tables on every change instead of patching state; fine for one player, revisit for many.
function useDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    const [players, progress, guesses, events, codes] = await Promise.all([
      adminSupabase.from('players').select('id, name, auth_user_id, game_status, current_checkpoint_order, started_at, finished_at').order('created_at'),
      adminSupabase.from('player_progress').select('player_id, status, arrived_at, completed_at, checkpoint:checkpoints(sequence_order)'),
      adminSupabase.from('big_guesses').select('player_id, rank, guessed_name').order('rank'),
      adminSupabase.from('game_events').select('id, player_id, event_type, details, created_at, checkpoint:checkpoints(sequence_order)').order('created_at', { ascending: false }).limit(60),
      adminSupabase.from('access_codes').select('player_id, label'), // the label holds the code the admin typed (hashed copy is what gates login)
    ])
    if ([players, progress, guesses, events, codes].some((r) => r.error)) return setError(true)
    setError(false)
    setData({
      players: players.data, progress: progress.data, guesses: guesses.data, events: events.data,
      labels: Object.fromEntries(codes.data.map((c) => [c.player_id, c.label])),
    })
  }, [])

  useEffect(() => {
    load()
    const channel = adminSupabase.channel('admin-dashboard')
    for (const table of TABLES) channel.on('postgres_changes', { event: '*', schema: 'public', table }, load)
    channel.subscribe()
    return () => { adminSupabase.removeChannel(channel) }
  }, [load])

  return { data, error, reload: load }
}

function PlayerCard({ player, label, progress, guesses, events, reload }) {
  const [armed, setArmed] = useState(false) // "Mark finished" waiting for its second tap
  const deleteDialog = useRef(null) // native modal <dialog>: focus trap, Esc and backdrop come free
  const [menu, setMenu] = useState(null) // order of the checkpoint whose ⋮ menu is open
  const [message, setMessage] = useState('')
  const rows = progress.filter((p) => p.player_id === player.id).sort((a, b) => a.checkpoint.sequence_order - b.checkpoint.sequence_order)
  const solved = rows.filter((r) => r.status === 'completed').length

  async function act(fn, args) {
    setArmed(false)
    deleteDialog.current?.close()
    setMenu(null)
    const { data, error } = await adminSupabase.rpc(fn, args)
    setMessage(error || !data?.ok ? `Couldn't do that (${error?.message ?? data?.reason}).` : '')
    reload()
  }
  const item = 'min-h-11 rounded-md px-3 text-left text-sm font-semibold hover:bg-ink-700'
  const btn = 'min-h-11 rounded-md border border-ink-700 px-3 text-sm font-semibold'

  return (
    <section className="rounded-md border border-ink-700 bg-ink-900 p-4">
      <h2 className="text-xl font-bold">{player.name ?? <span className="text-fog">Name not entered yet</span>}</h2>
      {label && <p className="font-mono text-sm text-fog">Access code: {label}</p>}
      {/* No sign-in account yet = the code hasn't been redeemed, so there is no game status to show. */}
      {player.auth_user_id && (
        <>
        <p className="mt-1 text-fog">
          {GAME_LABEL[player.game_status]}
          {player.current_checkpoint_order && ` · now at ${cpName(player.current_checkpoint_order)}`}
        </p>
        <p className="font-mono text-sm text-fog">Started {time(player.started_at)}{player.finished_at && ` · finished ${time(player.finished_at)}`}</p>
        </>
      )}

      <ol className="mt-4">
        {rows.map(({ checkpoint: { sequence_order: n }, status, arrived_at, completed_at }) => (
          <li key={n} className="relative flex items-start gap-3">
            {/* Vertical progress rail: the node shows this stop's status, the line below turns bone once it is solved. */}
            <div className="flex flex-col items-center self-stretch pt-1.5" aria-hidden="true">
              <span className={`size-3 rounded-full ${SEGMENT[status]}`} />
              <span className={`mt-1 w-0.5 flex-1 ${status === 'completed' ? 'bg-bone' : 'bg-ink-700'}`} />
            </div>
            <div className="min-w-0 flex-1 pb-4">
              <p className="font-semibold">{n}. {cpName(n)} <span className="font-normal text-fog">· {STATUS_LABEL[status]}</span></p>
              <p className="font-mono text-xs text-fog">
                {arrived_at ? `Arrived ${time(arrived_at)}` : 'Not arrived'}{completed_at && ` · Completed ${time(completed_at)}`}
              </p>
              {n === 4 && guesses.length > 0 && (
                <>
                  <p className="mt-2 text-sm font-semibold">Ranked guesses</p>
                  <ol className="list-decimal pl-6">{guesses.map((g) => <li key={g.rank}>{g.guessed_name}</li>)}</ol>
                </>
              )}
            </div>
            <button
              aria-label={`Actions for ${cpName(n)}`}
              aria-expanded={menu === n}
              onClick={() => setMenu(menu === n ? null : n)}
              className="grid size-11 shrink-0 place-items-center rounded-md border border-ink-700"
            >
              <DotsThreeVertical size={22} weight="bold" aria-hidden="true" />
            </button>
            {menu === n && (
              <>
              <div aria-hidden="true" className="fixed inset-0 z-0" onClick={() => setMenu(null)} /> {/* click outside to close */}
              <div className="absolute right-0 top-14 z-10 flex min-w-48 flex-col rounded-md border border-ink-700 bg-ink-800 p-1 shadow-lg">
                {status === 'locked' || status === 'available' ? (
                  <button className={item} onClick={() => act('admin_unlock', { p_player: player.id, p_order: n })}>Unlock</button>
                ) : (
                  <button className={item} onClick={() => act('admin_reset', { p_player: player.id, p_order: n })}>Reset</button>
                )}
              </div>
              </>
            )}
          </li>
        ))}
        {player.auth_user_id && (
          <li className="flex items-center gap-3">
            <span aria-hidden="true" className={`size-3 rounded-full ${FINAL_SEGMENT[player.game_status] ?? SEGMENT.locked}`} />
            <p className="font-semibold">{FINAL_DESTINATION.name} <span className="font-normal text-fog">· {FINAL_LABEL[player.game_status] ?? 'Locked'}</span></p>
          </li>
        )}
      </ol>
      {player.auth_user_id && <p className="mt-2 font-mono text-xs text-fog">{solved} of {rows.length} checkpoints solved</p>}

      {player.auth_user_id && (
        <>
        <h3 className="mt-5 font-semibold">Recent activity</h3>
        {events.length === 0 && <p className="mt-2 text-fog">Nothing yet.</p>}
        <ul className="mt-2 flex flex-col divide-y divide-ink-700">
          {events.slice(0, 10).map((e) => (
            <li key={e.id} className="py-3 first:pt-0">
              <p className="leading-relaxed">{describe(e)}</p>
              <p className="mt-0.5 font-mono text-xs text-fog">{time(e.created_at)}</p>
            </li>
          ))}
        </ul>
        </>
      )}

      {player.game_status === 'ready_for_reveal' && (
        <button
          className={`${btn} mt-5 w-full ${armed ? 'border-blood text-blood-text' : ''}`}
          onClick={() => (armed ? act('admin_finish', { p_player: player.id }) : setArmed(true))}
        >
          {armed ? 'Tap again to mark finished' : 'Mark game finished'}
        </button>
      )}
      <button className={`${btn} mt-3 w-full text-fog`} onClick={() => deleteDialog.current.showModal()}>Delete player</button>
      <dialog ref={deleteDialog} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-md border border-ink-700 bg-ink-900 p-5 text-bone backdrop:bg-black/70">
        <h3 className="text-lg font-bold">Delete this player?</h3>
        <div className="mt-5 flex gap-2">
          <button className={`${btn} flex-1`} onClick={() => deleteDialog.current.close()}>Cancel</button>
          <button className={`${btn} flex-1 border-blood text-blood-text`} onClick={() => act('admin_delete_player', { p_player: player.id })}>Delete</button>
        </div>
      </dialog>
      {message && <p role="status" className="mt-2 text-blood-text">{message}</p>}
    </section>
  )
}

const CREATE_ERRORS = {
  code_too_short: 'Use an access code of at least 8 characters.',
  code_taken: 'That access code is already in use.',
}

// Creating a Little = registering their access code. They type their own name the first time they use it.
function AddPlayer({ reload }) {
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')

  async function submit(e) {
    e.preventDefault()
    const { data, error } = await adminSupabase.rpc('admin_create_player', { p_code: code, p_label: code })
    if (error || !data?.ok) return setMessage(CREATE_ERRORS[data?.reason] ?? "Couldn't create the player. Try again.")
    setCode('')
    setMessage('')
    reload()
  }

  const input = 'min-h-12 rounded-md border border-ink-700 bg-ink-900 px-3 text-bone placeholder:text-fog'
  return (
    <form onSubmit={submit} className="flex flex-col gap-1 rounded-md border border-ink-700 bg-ink-900 p-3">
      <h2 className="text-lg font-bold">Add a Little</h2>
      <div className="flex gap-2">
        <input id="new-code" aria-label="Access code" placeholder="Access code" required minLength={8} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck="false" className={`${input} min-w-0 flex-1`} />
        <div className="shrink-0"><Button type="submit" className="min-h-12!">Add</Button></div>
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  )
}

export default function AdminHome() {
  const { data, error, reload } = useDashboard()
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pb-10 pt-8">
      <h1 className="text-3xl font-bold tracking-tight">Admin</h1>
      {error && <p role="alert" className="text-blood-text">Couldn't load the case data. Check your connection.</p>}
      {data && !data.players.length && <p className="text-fog">No players yet.</p>}
      {data?.players.map((p) => (
        <PlayerCard
          key={p.id}
          player={p}
          label={data.labels[p.id]}
          progress={data.progress}
          guesses={data.guesses.filter((g) => g.player_id === p.id)}
          events={data.events.filter((e) => e.player_id === p.id)}
          reload={reload}
        />
      ))}
      <AddPlayer reload={reload} />
      <Button variant="ghost" onClick={() => adminSupabase.auth.signOut()}>Sign out</Button>
    </main>
  )
}
