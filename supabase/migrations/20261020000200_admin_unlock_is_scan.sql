-- Admin "Unlock" now stands in for the NFC scan (e.g. a damaged tag): a locked or available checkpoint goes straight to
-- in_progress, exactly as scan_checkpoint would leave it, so the player can open the game right away.
-- Reasons: not_admin | unknown_checkpoint | already_started (in progress or completed: use Reset to redo it).
create or replace function public.admin_unlock(p_player uuid, p_order integer) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare v_cp uuid;
  begin
    if not (select public.is_admin()) then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
    select id into v_cp from public.checkpoints where sequence_order = p_order and is_enabled;
    if v_cp is null then return jsonb_build_object('ok', false, 'reason', 'unknown_checkpoint'); end if;

    perform public.ensure_progress(p_player);
    update public.player_progress set status = 'in_progress', arrived_at = now()
      where player_id = p_player and checkpoint_id = v_cp and status in ('locked', 'available');
    if not found then return jsonb_build_object('ok', false, 'reason', 'already_started'); end if;

    update public.players set
      game_status = case when game_status = 'not_started' then 'active' else game_status end,
      started_at = coalesce(started_at, now()), -- the stopwatch starts at the first activation, same as a scan
      current_checkpoint_order = p_order
      where id = p_player;
    insert into public.game_events (player_id, checkpoint_id, event_type, details)
      values (p_player, v_cp, 'admin_override', jsonb_build_object('action', 'unlock'));
    return jsonb_build_object('ok', true);
  end $$;
