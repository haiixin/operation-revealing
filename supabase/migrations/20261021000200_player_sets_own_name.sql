-- Players now enter only an access code to sign in and type their name afterwards, so a new player has no name yet.
alter table public.players alter column name drop not null; -- the existing check still rejects blank names

-- Save the signed-in player's name. Only the first call counts ("that will be the name"), so later calls are
-- harmless no-ops. Names are trimmed and must be 1-60 characters. Returns { ok, reason? }: invalid_name | not_signed_in.
create function public.set_my_name(p_name text) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare v_name text := btrim(coalesce(p_name, ''), E' \t\r\n');
  begin
    if length(v_name) not between 1 and 60 then return jsonb_build_object('ok', false, 'reason', 'invalid_name'); end if;
    update public.players set name = v_name
      where auth_user_id = (select auth.uid()) and name is null;
    if not found and not exists (select 1 from public.players where auth_user_id = (select auth.uid())) then
      return jsonb_build_object('ok', false, 'reason', 'not_signed_in');
    end if;
    return jsonb_build_object('ok', true);
  end $$;

revoke execute on function public.set_my_name(text) from public, anon;
grant execute on function public.set_my_name(text) to authenticated;
