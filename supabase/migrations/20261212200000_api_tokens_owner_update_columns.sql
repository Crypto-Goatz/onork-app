-- api_tokens: an owner may REVOKE their own token and nothing else.
--
-- Security review 2026-12-12. pwujhhmlrtxjmjzyttwn granted anon and
-- authenticated UPDATE (and INSERT) on every column of public.api_tokens, and
-- RLS (owners_revoke_own_tokens) only limits the rows to the caller's own. So a
-- signed-in user could, through PostgREST:
--   * rewrite location_id on their own token to any account id (the house one
--     included), which /api/auth/handoff/redeem then reported as theirs;
--   * set revoked back to false — undoing the single-use guard on a handoff
--     code, or an admin's revocation;
--   * push expires_at out, or widen scopes.
-- Every server path that writes this table uses the service role, which these
-- grants do not touch. The one owner write that remains legitimate is
-- "revoke", so that is the only one left, and it cannot be reversed by them.

revoke insert, update on table public.api_tokens from anon, authenticated;
grant update (revoked, revoked_at) on table public.api_tokens to authenticated;

create or replace function public.api_tokens_no_unrevoke()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.revoked is true and new.revoked is not true
     and current_user in ('anon', 'authenticated') then
    raise exception 'a revoked token cannot be re-enabled'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists api_tokens_no_unrevoke on public.api_tokens;
create trigger api_tokens_no_unrevoke
  before update on public.api_tokens
  for each row execute function public.api_tokens_no_unrevoke();
