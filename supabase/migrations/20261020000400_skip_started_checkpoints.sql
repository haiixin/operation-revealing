-- Unlocking a checkpoint skips every earlier one that is not completed, including one the player had started.
create or replace function public.admin_unlock(p_player uuid, p_order integer) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare
    v_cp      uuid;
    v_skipped integer;
  begin
    if not (select public.is_admin()) then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
    select id into v_cp from public.checkpoints where sequence_order = p_order and is_enabled;
    if v_cp is null then return jsonb_build_object('ok', false, 'reason', 'unknown_checkpoint'); end if;

    perform public.ensure_progress(p_player);
    update public.player_progress set status = 'in_progress', arrived_at = now()
      where player_id = p_player and checkpoint_id = v_cp and status in ('locked', 'available', 'skipped');
    if not found then return jsonb_build_object('ok', false, 'reason', 'already_started'); end if;

    update public.player_progress pp set status = 'skipped'
      from public.checkpoints c
      where c.id = pp.checkpoint_id and pp.player_id = p_player and c.sequence_order < p_order
        and pp.status in ('locked', 'available', 'in_progress');
    get diagnostics v_skipped = row_count;

    update public.players set
      game_status = case when game_status = 'not_started' then 'active' else game_status end,
      started_at = coalesce(started_at, now()), -- the stopwatch starts at the first activation, same as a scan
      current_checkpoint_order = p_order
      where id = p_player;
    insert into public.game_events (player_id, checkpoint_id, event_type, details)
      values (p_player, v_cp, 'admin_override', jsonb_build_object('action', 'unlock', 'skipped', v_skipped));
    return jsonb_build_object('ok', true);
  end $$;
