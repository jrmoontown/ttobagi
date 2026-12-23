-- 또바기 교사회 포털 DB. 새 Supabase 프로젝트에 한 번 실행합니다.
-- 권한: pending(승인 대기) < teacher(교사) < leader(교감단) < admin(교감)

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 20),
  role text not null default 'pending' check (role in ('pending','teacher','leader','admin')),
  created_at timestamptz not null default now()
);

create function public.is_member() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role <> 'pending') $$;
create function public.is_leader() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('leader','admin')) $$;
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin') $$;

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, left(coalesce(new.raw_user_meta_data->>'name', ''), 20));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- free: 자유게시판, suggest: 교감 건의사항, leader: 교감단 게시판
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  board text not null check (board in ('free','suggest','leader')),
  title text not null check (char_length(title) between 1 and 100),
  body text not null default '' check (char_length(body) <= 10000),
  images text[] not null default '{}' check (cardinality(images) <= 10),
  is_private boolean not null default false,
  status text not null default 'open' check (status in ('open','review','done')),
  author uuid default auth.uid() references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  check (board = 'suggest' or not is_private),
  check (board = 'free' or images = '{}')
);
create index on public.posts (board, created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  author uuid default auth.uid() references public.profiles on delete set null,
  created_at timestamptz not null default now()
);
create index on public.comments (post_id, created_at);

-- task: 할 일, lesson: 교안
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'task' check (kind in ('task','lesson')),
  title text not null check (char_length(title) between 1 and 100),
  detail text not null default '' check (char_length(detail) <= 2000),
  assignee uuid not null references public.profiles on delete cascade,
  due date not null,
  lesson_date date,
  link text check (link ~ '^https?://' and char_length(link) <= 1000),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  check (kind = 'task' or lesson_date is not null)
);
create index on public.tasks (assignee, due);

create table public.absences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  date date not null,
  reason text not null default '' check (char_length(reason) <= 200),
  unique (user_id, date)
);

-- 로그인 없이 공개되는 공지와 일정
create table public.notices (
  id uuid primary key default gen_random_uuid(),
  date date not null default (now() at time zone 'Asia/Seoul')::date,
  title text not null check (char_length(title) between 1 and 100),
  body text not null default '' check (char_length(body) <= 5000),
  pin boolean not null default false,
  topic text check (topic in ('retreat'))
);
create table public.events (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  end_date date check (end_date > date),
  title text not null check (char_length(title) between 1 and 100),
  note text not null default '' check (char_length(note) <= 200)
);

create table public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%'),
  user_id uuid not null references public.profiles on delete cascade,
  p256dh text not null,
  auth text not null
);
create index on public.push_subscriptions (user_id);
create table public.push_log (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  people int not null default 0,
  sent int not null default 0,
  created_at timestamptz not null default now()
);
-- 서버(service_role)만 읽습니다. 푸시 키는 push 함수가 처음 실행될 때 만듭니다.
create table public.app_secrets (
  id int primary key default 1 check (id = 1),
  vapid_public text,
  vapid_private text,
  cron_key text not null default gen_random_uuid()::text
);
insert into public.app_secrets default values;

-- 접근 규칙
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.tasks enable row level security;
alter table public.absences enable row level security;
alter table public.notices enable row level security;
alter table public.events enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.push_log enable row level security;
alter table public.app_secrets enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant select on public.notices, public.events to anon, authenticated;
grant insert, delete on public.notices, public.events to authenticated;
grant select on public.profiles, public.posts, public.comments, public.tasks, public.absences, public.push_log to authenticated;
grant update (name) on public.profiles to authenticated;
grant insert (board, title, body, images, is_private), update (title, body, is_private), delete on public.posts to authenticated;
grant insert (post_id, body), delete on public.comments to authenticated;
grant insert (kind, title, detail, assignee, due, lesson_date), delete on public.tasks to authenticated;
grant insert (date, reason), delete on public.absences to authenticated;

create policy "본인, 교사끼리, 교감" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()) or ((select public.is_member()) and role <> 'pending'));
create policy "본인 이름" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "글 읽기" on public.posts for select to authenticated using ((select public.is_member()) and case board
  when 'free' then true
  when 'leader' then (select public.is_leader())
  else not is_private or author = (select auth.uid()) or (select public.is_admin()) end);
create policy "글 쓰기" on public.posts for insert to authenticated
  with check ((select public.is_member()) and author = (select auth.uid()) and (board <> 'leader' or (select public.is_leader())));
create policy "글 고치기" on public.posts for update to authenticated
  using ((select public.is_member()) and author = (select auth.uid())) with check (author = (select auth.uid()));
create policy "글 지우기" on public.posts for delete to authenticated
  using ((select public.is_member()) and (author = (select auth.uid()) or (select public.is_admin())));

create policy "읽을 수 있는 글의 댓글" on public.comments for select to authenticated using (exists (select 1 from public.posts p where p.id = post_id));
create policy "댓글 쓰기" on public.comments for insert to authenticated
  with check (author = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));
create policy "댓글 지우기" on public.comments for delete to authenticated
  using ((select public.is_member()) and (author = (select auth.uid()) or (select public.is_admin())));

create policy "교안 담당은 교사 모두, 할 일은 본인과 교감단" on public.tasks for select to authenticated
  using ((select public.is_member()) and (kind = 'lesson' or assignee = (select auth.uid()) or (select public.is_leader())));
create policy "교감이 배정" on public.tasks for insert to authenticated with check ((select public.is_admin()));
create policy "교감이 삭제" on public.tasks for delete to authenticated using ((select public.is_admin()));

create policy "본인과 교감단" on public.absences for select to authenticated
  using ((select public.is_member()) and (user_id = (select auth.uid()) or (select public.is_leader())));
create policy "본인 입력" on public.absences for insert to authenticated with check ((select public.is_member()) and user_id = (select auth.uid()));
create policy "본인 취소" on public.absences for delete to authenticated using (user_id = (select auth.uid()));

create policy "누구나" on public.notices for select to anon, authenticated using (true);
create policy "교감단 등록" on public.notices for insert to authenticated with check ((select public.is_leader()));
create policy "교감단 삭제" on public.notices for delete to authenticated using ((select public.is_leader()));
create policy "누구나" on public.events for select to anon, authenticated using (true);
create policy "교감단 등록" on public.events for insert to authenticated with check ((select public.is_leader()));
create policy "교감단 삭제" on public.events for delete to authenticated using ((select public.is_leader()));
create policy "교감 발송 기록" on public.push_log for select to authenticated using ((select public.is_admin()));

-- 화면에서 부르는 함수
create function public.set_role(target uuid, new_role text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception '교감만 할 수 있습니다.' using errcode = '42501'; end if;
  if target = auth.uid() then raise exception '본인 권한은 바꿀 수 없습니다.' using errcode = '42501'; end if;
  update public.profiles set role = new_role where id = target;
end $$;
create function public.set_status(post uuid, new_status text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception '교감만 할 수 있습니다.' using errcode = '42501'; end if;
  update public.posts set status = new_status where id = post and board = 'suggest';
end $$;
create function public.finish_task(task uuid, done boolean, new_link text default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.tasks set done_at = case when done then now() end, link = case when done then nullif(new_link, '') end
  where id = task and public.is_member() and (assignee = auth.uid() or public.is_admin());
  if not found then raise exception '본인에게 배정된 일만 바꿀 수 있습니다.' using errcode = '42501'; end if;
end $$;
create function public.save_push(new_endpoint text, new_p256dh text, new_auth text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception '승인된 교사만 할 수 있습니다.' using errcode = '42501'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values (new_endpoint, auth.uid(), new_p256dh, new_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
create function public.remove_push(old_endpoint text) returns void language sql security definer set search_path = '' as
$$ delete from public.push_subscriptions where endpoint = old_endpoint and user_id = auth.uid() $$;
-- 제출된 교안은 누구나 봅니다. 담당교사 이름은 내보내지 않습니다.
create function public.public_lessons() returns table (title text, date date, url text) language sql stable security definer set search_path = '' as
$$ select t.title, t.lesson_date, t.link from public.tasks t where t.kind = 'lesson' and t.done_at is not null and t.link is not null order by t.lesson_date desc $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_member(), public.is_leader(), public.is_admin(), public.set_role(uuid, text), public.set_status(uuid, text),
  public.finish_task(uuid, boolean, text), public.save_push(text, text, text), public.remove_push(text) to authenticated;
grant execute on function public.public_lessons() to anon, authenticated;

-- 게시판 사진 (비공개 보관함, 본인 폴더에만 올림)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('photos', 'photos', false, 2097152, array['image/jpeg']);
create policy "교사만 사진 보기" on storage.objects for select to authenticated using (bucket_id = 'photos' and (select public.is_member()));
create policy "본인 폴더에 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select public.is_member()) and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "본인과 교감이 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
