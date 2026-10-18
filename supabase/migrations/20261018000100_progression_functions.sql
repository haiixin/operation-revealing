-- Server-side progression (DATA_MODEL.md "Backend progression rules").
--
-- The browser never writes progress. It calls these SECURITY DEFINER functions, which run as the table owner,
-- identify the player from the session (auth.uid()), validate everything, and change state in one transaction.
-- Every function is idempotent: repeating a request never creates duplicate rows or moves state backwards.

-- Secret challenge answers: hash only, no browser access (same lockdown as `admins`).
create table public.challenge_answers (
  checkpoint_id uuid primary key references public.checkpoints (id) on delete cascade,
  answer_hash   text not null check (answer_hash ~ '^[0-9a-f]{64}$')
);
alter table public.challenge_answers enable row level security;
revoke all on public.challenge_answers from anon, authenticated;
comment on table public.challenge_answers is
  'sha256 of the answer lowercased with everything except a-z0-9 removed. Set by the owner via SQL; never readable by browser roles.';

-- Internal helpers: not callable through the API.
create function public.ensure_progress(p_player uuid) returns void
  language sql security definer set search_path = ''
  as $$
    insert into public.player_progress (player_id, checkpoint_id, status)
    select p_player, c.id, case when c.sequence_order = 1 then 'available' else 'locked' end
    from public.checkpoints c
    where c.is_enabled
    on conflict (player_id, checkpoint_id) do nothing
  $$;

-- The player's state in the shape the frontend uses. Timestamps are epoch milliseconds.
create function public.progress_json(p_player uuid) returns jsonb
  language sql stable security definer set search_path = ''
  as $$
    select jsonb_build_object(
      'name', p.name,
      'gameStatus', p.game_status,
      'startedAt', (extract(epoch from p.started_at) * 1000)::bigint,
      'checkpoints', coalesce((
        select jsonb_object_agg(c.sequence_order::text, jsonb_build_object(
          'status', pp.status,
          'arrivedAt', (extract(epoch from pp.arrived_at) * 1000)::bigint,
          'completedAt', (extract(epoch from pp.completed_at) * 1000)::bigint))
        from public.player_progress pp
        join public.checkpoints c on c.id = pp.checkpoint_id
        where pp.player_id = p.id), '{}'::jsonb))
    from public.players p
    where p.id = p_player
  $$;

revoke execute on function public.ensure_progress(uuid), public.progress_json(uuid) from public, anon, authenticated;

-- The signed-in player's state. Creates their missing progress rows on first call (checkpoint 1 available).
-- Returns null when the caller has no player (not signed in, or an admin-only account).
create function public.my_progress() returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare v_player public.players;
  begin
    select * into v_player from public.players where auth_user_id = (select auth.uid()) for update;
    if not found then return null; end if;
    perform public.ensure_progress(v_player.id);
    return public.progress_json(v_player.id);
  end $$;

-- Present an NFC/QR token. Valid only for the checkpoint that is currently available (or already reached).
-- Returns { ok, reason?, checkpointId? } where checkpointId is the checkpoint's sequence_order.
create function public.scan_checkpoint(p_token text) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare
    v_player public.players;
    v_cp     public.checkpoints;
    v_row    public.player_progress;
  begin
    select * into v_player from public.players where auth_user_id = (select auth.uid()) for update;
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;
    perform public.ensure_progress(v_player.id);

    select * into v_cp from public.checkpoints
      where is_enabled
        and tag_token_hash = encode(sha256(convert_to(lower(btrim(coalesce(p_token, ''))), 'UTF8')), 'hex');
    if not found then return jsonb_build_object('ok', false, 'reason', 'invalid_token'); end if;

    select * into v_row from public.player_progress
      where player_id = v_player.id and checkpoint_id = v_cp.id for update;

    if v_row.status = 'locked' then
      return jsonb_build_object('ok', false, 'reason', 'wrong_checkpoint', 'checkpointId', v_cp.sequence_order);
    end if;

    if v_row.status = 'available' then
      update public.player_progress set status = 'in_progress', arrived_at = now() where id = v_row.id;
      update public.players set
        game_status = case when game_status = 'not_started' then 'active' else game_status end,
        started_at = coalesce(started_at, now()), -- stopwatch starts at first activation
        current_checkpoint_order = v_cp.sequence_order
        where id = v_player.id;
      insert into public.game_events (player_id, checkpoint_id, event_type)
        values (v_player.id, v_cp.id, 'checkpoint_scanned');
    end if;

    return jsonb_build_object('ok', true, 'checkpointId', v_cp.sequence_order);
  end $$;

-- Submit the answer for a checkpoint. On success: completes it and unlocks the next one (or readies the reveal).
-- Returns { ok, reason? }: not_in_progress | wrong_answer | no_challenge | rate_limited | unknown_checkpoint.
create function public.complete_checkpoint(p_order integer, p_answer text) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare
    v_player   public.players;
    v_cp       public.checkpoints;
    v_row      public.player_progress;
    v_expected text;
    v_next     uuid;
  begin
    select * into v_player from public.players where auth_user_id = (select auth.uid()) for update;
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;
    perform public.ensure_progress(v_player.id);

    select * into v_cp from public.checkpoints where sequence_order = p_order and is_enabled;
    if not found then return jsonb_build_object('ok', false, 'reason', 'unknown_checkpoint'); end if;

    select * into v_row from public.player_progress
      where player_id = v_player.id and checkpoint_id = v_cp.id for update;

    if v_row.status = 'completed' then return jsonb_build_object('ok', true); end if; -- idempotent
    if v_row.status <> 'in_progress' then return jsonb_build_object('ok', false, 'reason', 'not_in_progress'); end if;

    -- Rate limit repeated wrong answers: 10 per checkpoint per minute.
    if (select count(*) from public.game_events
          where player_id = v_player.id and checkpoint_id = v_cp.id
            and event_type = 'answer_rejected' and created_at > now() - interval '1 minute') >= 10 then
      return jsonb_build_object('ok', false, 'reason', 'rate_limited');
    end if;

    select answer_hash into v_expected from public.challenge_answers where checkpoint_id = v_cp.id;
    if v_expected is distinct from encode(sha256(convert_to(
         lower(regexp_replace(coalesce(p_answer, ''), '[^a-zA-Z0-9]', '', 'g')), 'UTF8')), 'hex') then
      insert into public.game_events (player_id, checkpoint_id, event_type)
        values (v_player.id, v_cp.id, 'answer_rejected');
      return jsonb_build_object('ok', false, 'reason', case when v_expected is null then 'no_challenge' else 'wrong_answer' end);
    end if;

    update public.player_progress set status = 'completed', completed_at = now() where id = v_row.id;

    select id into v_next from public.checkpoints where sequence_order = p_order + 1 and is_enabled;
    if v_next is not null then
      update public.player_progress set status = 'available'
        where player_id = v_player.id and checkpoint_id = v_next and status = 'locked';
      update public.players set current_checkpoint_order = p_order + 1 where id = v_player.id;
    else
      update public.players set game_status = 'ready_for_reveal' where id = v_player.id and game_status <> 'finished';
    end if;

    insert into public.game_events (player_id, checkpoint_id, event_type)
      values (v_player.id, v_cp.id, 'challenge_completed');
    return jsonb_build_object('ok', true);
  end $$;

-- Only signed-in players may call the three public entry points.
revoke execute on function public.my_progress(), public.scan_checkpoint(text), public.complete_checkpoint(integer, text)
  from public, anon;
grant execute on function public.my_progress(), public.scan_checkpoint(text), public.complete_checkpoint(integer, text)
  to authenticated;
