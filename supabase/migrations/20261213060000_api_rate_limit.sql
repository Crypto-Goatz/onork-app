-- Per-key request counter shared by every server instance (lib/security/guards.ts rateLimit).
-- Service role only: no RLS policy, no grants to anon/authenticated.
create table if not exists public.api_rate_hits (
  bucket       text        not null,
  window_start timestamptz not null,
  n            integer     not null default 0,
  primary key (bucket, window_start)
);
alter table public.api_rate_hits enable row level security;
revoke all on public.api_rate_hits from anon, authenticated;

create or replace function public.api_rate_bump(p_bucket text, p_window_seconds integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  w  timestamptz := to_timestamp(floor(extract(epoch from now()) / greatest(p_window_seconds, 1)) * greatest(p_window_seconds, 1));
  c  integer;
begin
  insert into public.api_rate_hits as h (bucket, window_start, n)
  values (p_bucket, w, 1)
  on conflict (bucket, window_start) do update set n = h.n + 1
  returning n into c;
  if random() < 0.01 then
    delete from public.api_rate_hits where window_start < now() - interval '2 days';
  end if;
  return c;
end;
$$;
revoke all on function public.api_rate_bump(text, integer) from public, anon, authenticated;
grant execute on function public.api_rate_bump(text, integer) to service_role;
