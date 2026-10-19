-- Checkpoint 2 "Are You Human?" CAPTCHA. The server picks the 9 photos and remembers them; the browser only learns the
-- photo ids, never which ones show the Little. Run after 20261018000100_progression_functions.sql.

-- Which photos show the Little. Owner-maintained via SQL; browser roles get no access (same lockdown as `admins`).
create table public.captcha_images (
  id         text primary key check (id ~ '^[a-z0-9_-]+$'), -- also the file name in public/captcha/
  is_little  boolean not null
);
alter table public.captcha_images enable row level security;
revoke all on public.captcha_images from anon, authenticated;

-- The puzzle each player is currently looking at (one row per player, replaced on every new puzzle).
create table public.captcha_puzzles (
  player_id  uuid primary key references public.players (id) on delete cascade,
  image_ids  text[] not null
);
alter table public.captcha_puzzles enable row level security;
revoke all on public.captcha_puzzles from anon, authenticated;

-- The shared tail of complete_checkpoint, so every challenge type completes a checkpoint the same way:
-- mark it done, unlock the next one (or ready the reveal), and log it. Internal: not callable through the API.
create function public.finish_checkpoint(p_player uuid, p_cp uuid, p_order integer) returns void
  language plpgsql security definer set search_path = ''
  as $$
  declare v_next uuid;
  begin
    update public.player_progress set status = 'completed', completed_at = now()
      where player_id = p_player and checkpoint_id = p_cp;

    select id into v_next from public.checkpoints where sequence_order = p_order + 1 and is_enabled;
    if v_next is not null then
      update public.player_progress set status = 'available'
        where player_id = p_player and checkpoint_id = v_next and status = 'locked';
      update public.players set current_checkpoint_order = p_order + 1 where id = p_player;
    else
      update public.players set game_status = 'ready_for_reveal' where id = p_player and game_status <> 'finished';
    end if;

    insert into public.game_events (player_id, checkpoint_id, event_type) values (p_player, p_cp, 'challenge_completed');
  end $$;
revoke execute on function public.finish_checkpoint(uuid, uuid, integer) from public, anon, authenticated;

-- complete_checkpoint, unchanged except that it now ends by calling finish_checkpoint.
create or replace function public.complete_checkpoint(p_order integer, p_answer text) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare
    v_player   public.players;
    v_cp       public.checkpoints;
    v_row      public.player_progress;
    v_expected text;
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

    perform public.finish_checkpoint(v_player.id, v_cp.id, p_order);
    return jsonb_build_object('ok', true);
  end $$;

-- Start (or restart) the CAPTCHA: 3 or 4 photos of the Little mixed with friends, shuffled, 9 in total.
-- Returns { ok, images?: [id x 9], reason? } where reason is not_in_progress | no_puzzle (not enough photos seeded).
create function public.captcha_puzzle() returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare
    v_player public.players;
    v_status text;
    v_little integer := 3 + floor(random() * 2)::integer;
    v_ids    text[];
  begin
    select * into v_player from public.players where auth_user_id = (select auth.uid()) for update;
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;

    select pp.status into v_status from public.player_progress pp
      join public.checkpoints c on c.id = pp.checkpoint_id
      where pp.player_id = v_player.id and c.sequence_order = 2;
    if v_status is distinct from 'in_progress' then return jsonb_build_object('ok', false, 'reason', 'not_in_progress'); end if;

    select array_agg(id order by random()) into v_ids from (
      (select id from public.captcha_images where is_little order by random() limit v_little)
      union all
      (select id from public.captcha_images where not is_little order by random() limit 9 - v_little)
    ) picked;
    if coalesce(cardinality(v_ids), 0) <> 9 then return jsonb_build_object('ok', false, 'reason', 'no_puzzle'); end if;

    insert into public.captcha_puzzles (player_id, image_ids) values (v_player.id, v_ids)
      on conflict (player_id) do update set image_ids = excluded.image_ids;
    return jsonb_build_object('ok', true, 'images', to_jsonb(v_ids));
  end $$;

-- Check the player's selection against the puzzle they were shown. Correct (every Little photo and nothing else)
-- completes checkpoint 2. Wrong is logged, rate limited like other answers, and discards the puzzle so the next
-- captcha_puzzle() call deals a fresh arrangement. Returns { ok, reason? }.
create function public.submit_captcha(p_selected text[]) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare
    v_player public.players;
    v_cp     public.checkpoints;
    v_row    public.player_progress;
    v_shown  text[];
    v_right  text[];
  begin
    select * into v_player from public.players where auth_user_id = (select auth.uid()) for update;
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;

    select * into v_cp from public.checkpoints where sequence_order = 2 and is_enabled;
    select * into v_row from public.player_progress
      where player_id = v_player.id and checkpoint_id = v_cp.id for update;
    if v_row.status = 'completed' then return jsonb_build_object('ok', true); end if; -- idempotent
    if v_row.status is distinct from 'in_progress' then return jsonb_build_object('ok', false, 'reason', 'not_in_progress'); end if;

    if (select count(*) from public.game_events
          where player_id = v_player.id and checkpoint_id = v_cp.id
            and event_type = 'answer_rejected' and created_at > now() - interval '1 minute') >= 10 then
      return jsonb_build_object('ok', false, 'reason', 'rate_limited');
    end if;

    select image_ids into v_shown from public.captcha_puzzles where player_id = v_player.id;
    if v_shown is null then return jsonb_build_object('ok', false, 'reason', 'no_puzzle'); end if;

    select coalesce(array_agg(id order by id), '{}') into v_right
      from public.captcha_images where is_little and id = any (v_shown);

    if v_right is distinct from coalesce((select array_agg(distinct s order by s) from unnest(p_selected) s), '{}') then
      delete from public.captcha_puzzles where player_id = v_player.id;
      insert into public.game_events (player_id, checkpoint_id, event_type) values (v_player.id, v_cp.id, 'answer_rejected');
      return jsonb_build_object('ok', false, 'reason', 'wrong_answer');
    end if;

    delete from public.captcha_puzzles where player_id = v_player.id;
    perform public.finish_checkpoint(v_player.id, v_cp.id, 2);
    return jsonb_build_object('ok', true);
  end $$;

revoke execute on function public.captcha_puzzle(), public.submit_captcha(text[]) from public, anon;
grant execute on function public.captcha_puzzle(), public.submit_captcha(text[]) to authenticated;
