-- Admins create and delete Littles. Creating one registers an access code and an (unnamed) player row for it;
-- the player types their own name after redeeming the code. Deleting removes the player and everything of theirs.

-- Each registered code belongs to one player. Deleting the player deletes the code, so it stops working.
alter table public.access_codes add column player_id uuid unique references public.players (id) on delete cascade;

-- The dashboard may read who a code is for, never the hash itself.
create policy "admin reads codes" on public.access_codes for select to authenticated using ((select public.is_admin()));
grant select (player_id, label) on public.access_codes to authenticated;

-- Create a Little: stores the code's hash (trimmed + lowercased, exactly as the login checks it) and a player row.
-- The plain code only travels over HTTPS in this call and is never stored.
-- Returns { ok, reason? }: not_admin | code_too_short | code_taken.
create function public.admin_create_player(p_code text, p_label text) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare
    v_code   text := lower(btrim(coalesce(p_code, ''), E' \t\r\n'));
    v_hash   text;
    v_player uuid;
  begin
    if not (select public.is_admin()) then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
    if length(v_code) < 8 then return jsonb_build_object('ok', false, 'reason', 'code_too_short'); end if; -- wrong guesses are not rate limited
    v_hash := encode(sha256(convert_to(v_code, 'UTF8')), 'hex');
    if exists (select 1 from public.access_codes where code_hash = v_hash) then
      return jsonb_build_object('ok', false, 'reason', 'code_taken');
    end if;

    insert into public.players default values returning id into v_player;
    insert into public.access_codes (code_hash, label, player_id)
      values (v_hash, left(btrim(coalesce(p_label, '')), 60), v_player);
    return jsonb_build_object('ok', true);
  end $$;

-- Delete a Little and all of their data: progress, guesses and activity cascade from the player, the access code
-- goes with them, and so does their sign-in account (unless it is an admin's). Cannot be undone.
create function public.admin_delete_player(p_player uuid) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare v_user uuid;
  begin
    if not (select public.is_admin()) then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
    select auth_user_id into v_user from public.players where id = p_player;
    if not found then return jsonb_build_object('ok', false, 'reason', 'unknown_player'); end if;

    delete from public.players where id = p_player;
    delete from auth.users where id = v_user and not exists (select 1 from public.admins where user_id = v_user);
    return jsonb_build_object('ok', true);
  end $$;

revoke execute on function public.admin_create_player(text, text), public.admin_delete_player(uuid) from public, anon;
grant execute on function public.admin_create_player(text, text), public.admin_delete_player(uuid) to authenticated;
