-- 이름과 비밀번호 로그인. schema.sql 다음에 실행합니다.
-- 가입, 로그인, 비밀번호 변경은 account 함수만 처리합니다. Supabase에 직접 가입해도 회원이 되지 않습니다.
drop trigger on_auth_user_created on auth.users;
drop function public.handle_new_user();
alter table public.profiles alter column name drop default, add constraint profiles_name_format check (name ~ '^[가-힣]{2,10}$'), add constraint profiles_name_key unique (name);
-- 초기비밀번호를 바꾸기 전에는 아무 권한도 없습니다.
alter table public.profiles add column must_change boolean not null default false;
alter table public.app_secrets add column auth_key text not null default gen_random_uuid()::text || gen_random_uuid()::text;

create or replace function public.is_member() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role <> 'pending' and not must_change) $$;
create or replace function public.is_leader() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('leader','admin') and not must_change) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin' and not must_change) $$;

-- 이름은 로그인 아이디이므로 본인이 바꾸지 못합니다. must_change 는 본인과 교감만 함수로 확인합니다.
drop policy "본인 이름" on public.profiles;
revoke all on public.profiles from authenticated;
grant select (id, name, role, created_at) on public.profiles to authenticated;
create function public.my_profile() returns table (id uuid, name text, role text, must_change boolean) language sql stable security definer set search_path = '' as
$$ select p.id, p.name, p.role, p.must_change from public.profiles p where p.id = auth.uid() $$;
create function public.initial_passwords() returns setof uuid language sql stable security definer set search_path = '' as
$$ select p.id from public.profiles p where p.must_change and public.is_admin() $$;

-- 이름마다 15분에 5번까지만 비밀번호를 확인합니다.
create table public.login_guard (user_id uuid primary key references public.profiles on delete cascade, tries int not null, since timestamptz not null);
alter table public.login_guard enable row level security;
revoke all on public.login_guard from anon, authenticated;
grant all on public.login_guard to service_role;
create function public.login_try(target uuid) returns boolean language sql security definer set search_path = '' as $$
  insert into public.login_guard as g values (target, 1, now()) on conflict (user_id) do update set
    tries = case when g.since < now() - interval '15 minutes' then 1 else g.tries + 1 end,
    since = case when g.since < now() - interval '15 minutes' then now() else g.since end
  returning tries <= 5 $$;

revoke execute on function public.my_profile(), public.initial_passwords(), public.login_try(uuid) from public, anon, authenticated;
grant execute on function public.my_profile(), public.initial_passwords() to authenticated;
grant execute on function public.login_try(uuid) to service_role;
