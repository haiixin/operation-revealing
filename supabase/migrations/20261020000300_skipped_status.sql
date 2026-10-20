-- New checkpoint status `skipped`: an admin unlocked a later checkpoint while this one was never played.
-- A skipped checkpoint is not playable (scanning its tag says wrong checkpoint) until an admin resets it.

-- Re-create the two status checks (they were unnamed) so they allow `skipped`, which has no arrival time.
do $$ declare c record; begin
  for c in select conname from pg_constraint
           where conrelid = 'public.player_progress'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%locked%'
  loop execute format('alter table public.player_progress drop constraint %I', c.conname); end loop;
end $$;
alter table public.player_progress
  add constraint player_progress_status_check
    check (status in ('locked', 'available', 'in_progress', 'completed', 'skipped')),
  add constraint player_progress_arrived_check
    check (status in ('locked', 'available', 'skipped') or arrived_at is not null);

-- Unlock = a completed scan; every earlier checkpoint the player never started becomes skipped.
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
        and pp.status in ('locked', 'available');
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

-- scan_checkpoint, unchanged except that a skipped checkpoint is treated like a locked one.
create or replace function public.scan_checkpoint(p_token text) returns jsonb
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

    if v_row.status in ('locked', 'skipped') then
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
