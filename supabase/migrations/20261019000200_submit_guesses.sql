-- Checkpoint 4 "Place Your Bets": save the player's ranked identity guesses and complete the checkpoint in one
-- transaction, so the final destination can never unlock without the guesses being stored.
-- Names are trimmed (spaces, tabs, newlines), blanks dropped, and case-insensitive duplicates removed (first one
-- wins); the array order becomes rank 1, 2, 3... Returns { ok, reason? }: not_in_progress | no_guesses | too_many | invalid.
create function public.submit_guesses(p_names text[]) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare
    v_player public.players;
    v_cp     public.checkpoints;
    v_row    public.player_progress;
    v_names  text[];
  begin
    select * into v_player from public.players where auth_user_id = (select auth.uid()) for update;
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;

    select * into v_cp from public.checkpoints where sequence_order = 4 and is_enabled;
    select * into v_row from public.player_progress
      where player_id = v_player.id and checkpoint_id = v_cp.id for update;
    if v_row.status = 'completed' then return jsonb_build_object('ok', true); end if; -- idempotent: keeps the first submission
    if v_row.status is distinct from 'in_progress' then return jsonb_build_object('ok', false, 'reason', 'not_in_progress'); end if;

    select coalesce(array_agg(name order by first_pos), '{}') into v_names from (
      select (array_agg(btrim(x, E' \t\r\n') order by pos))[1] as name, min(pos) as first_pos
      from unnest(p_names) with ordinality as t(x, pos)
      where btrim(x, E' \t\r\n') <> ''
      group by lower(btrim(x, E' \t\r\n'))
    ) cleaned;

    if cardinality(v_names) = 0 then return jsonb_build_object('ok', false, 'reason', 'no_guesses'); end if;
    if cardinality(v_names) > 20 then return jsonb_build_object('ok', false, 'reason', 'too_many'); end if;
    if exists (select 1 from unnest(v_names) n where length(n) > 60) then
      return jsonb_build_object('ok', false, 'reason', 'invalid');
    end if;

    delete from public.big_guesses where player_id = v_player.id;
    insert into public.big_guesses (player_id, rank, guessed_name)
      select v_player.id, pos, n from unnest(v_names) with ordinality as t(n, pos);
    insert into public.game_events (player_id, checkpoint_id, event_type, details)
      values (v_player.id, v_cp.id, 'guess_submitted', jsonb_build_object('count', cardinality(v_names)));

    perform public.finish_checkpoint(v_player.id, v_cp.id, 4);
    return jsonb_build_object('ok', true);
  end $$;

revoke execute on function public.submit_guesses(text[]) from public, anon;
grant execute on function public.submit_guesses(text[]) to authenticated;
