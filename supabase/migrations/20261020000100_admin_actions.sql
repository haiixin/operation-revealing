-- Milestone 5 admin actions. Admins have read-only table access (see the RLS migration), so every write is a
-- SECURITY DEFINER function that checks is_admin() itself and logs an `admin_override` event.
-- All return { ok, reason? }: not_admin | unknown_checkpoint | not_locked | not_ready.

-- Unlock a checkpoint by hand (e.g. a damaged tag): locked -> available. Anything else is left alone.
create function public.admin_unlock(p_player uuid, p_order integer) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare v_cp uuid;
  begin
    if not (select public.is_admin()) then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
    select id into v_cp from public.checkpoints where sequence_order = p_order and is_enabled;
    if v_cp is null then return jsonb_build_object('ok', false, 'reason', 'unknown_checkpoint'); end if;

    perform public.ensure_progress(p_player);
    update public.player_progress set status = 'available'
      where player_id = p_player and checkpoint_id = v_cp and status = 'locked';
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_locked'); end if;

    update public.players set current_checkpoint_order = p_order where id = p_player;
    insert into public.game_events (player_id, checkpoint_id, event_type, details)
      values (p_player, v_cp, 'admin_override', jsonb_build_object('action', 'unlock'));
    return jsonb_build_object('ok', true);
  end $$;

-- Redo a challenge: this checkpoint becomes available again and every later one locks, so progression stays in
-- order. Also clears what the redone stops saved: the leftover CAPTCHA puzzle (checkpoint 2) and the guesses (4).
create function public.admin_reset(p_player uuid, p_order integer) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare v_cp uuid;
  begin
    if not (select public.is_admin()) then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
    select id into v_cp from public.checkpoints where sequence_order = p_order and is_enabled;
    if v_cp is null then return jsonb_build_object('ok', false, 'reason', 'unknown_checkpoint'); end if;

    perform public.ensure_progress(p_player);
    update public.player_progress pp
      set status = case when c.sequence_order = p_order then 'available' else 'locked' end,
          arrived_at = null, completed_at = null
      from public.checkpoints c
      where c.id = pp.checkpoint_id and pp.player_id = p_player and c.sequence_order >= p_order;

    if p_order <= 2 then delete from public.captcha_puzzles where player_id = p_player; end if;
    if p_order <= 4 then delete from public.big_guesses where player_id = p_player; end if;

    update public.players
      set current_checkpoint_order = p_order, game_status = 'active', finished_at = null
      where id = p_player;
    insert into public.game_events (player_id, checkpoint_id, event_type, details)
      values (p_player, v_cp, 'admin_override', jsonb_build_object('action', 'reset'));
    return jsonb_build_object('ok', true);
  end $$;

-- Mark the game finished after the in-person reveal. Only valid once the player is ready for the reveal.
create function public.admin_finish(p_player uuid) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  begin
    if not (select public.is_admin()) then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
    update public.players set game_status = 'finished', finished_at = coalesce(finished_at, now())
      where id = p_player and game_status in ('ready_for_reveal', 'finished');
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_ready'); end if;
    insert into public.game_events (player_id, event_type, details)
      values (p_player, 'admin_override', jsonb_build_object('action', 'finish'));
    return jsonb_build_object('ok', true);
  end $$;

revoke execute on function public.admin_unlock(uuid, integer), public.admin_reset(uuid, integer), public.admin_finish(uuid)
  from public, anon;
grant execute on function public.admin_unlock(uuid, integer), public.admin_reset(uuid, integer), public.admin_finish(uuid)
  to authenticated;

-- Live dashboard: realtime delivers only rows the subscriber can SELECT, so players still see nothing of others.
-- Guarded because the publication only exists on Supabase (not in the local test database).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.players, public.player_progress, public.big_guesses, public.game_events;
  end if;
end $$;
