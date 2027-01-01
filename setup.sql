-- 拾頁作品集：Supabase 資料庫設定
-- 用法：Supabase → SQL Editor → New query，整份貼上按 Run。重複執行不會刪除資料。
-- 所有名稱都以 folio_ 開頭，可以和你其他網站共用同一個 Supabase 專案。
begin;

-- ───────── 資料表 ─────────
create table if not exists public.folio_profiles (                       -- 使用者與角色
  id         uuid primary key references auth.users on delete cascade,
  username   text not null default '',
  name       text not null check (char_length(name) between 1 and 30),
  role       text not null default 'student' check (role in ('student','teacher')),
  created_by uuid references auth.users on delete set null      -- 由哪位老師建立（只有他能重設密碼）
);

create table if not exists public.folio_classes (                        -- 班級
  id         uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.folio_profiles on delete cascade,
  name       text not null check (char_length(name) between 1 and 20),
  code       text not null unique,                  -- 6 碼加入代碼，由觸發器產生
  join_open  boolean not null default true,         -- 全班到齊後可關閉加入
  created_at timestamptz not null default now()
);

create table if not exists public.folio_class_members (                  -- 班級 × 學生
  class_id   uuid references public.folio_classes on delete cascade,
  student_id uuid references public.folio_profiles on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index if not exists folio_ix1 on public.folio_class_members (student_id);

create table if not exists public.folio_templates (                      -- 老師的模板
  id         uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.folio_profiles on delete cascade,
  title      text not null,
  look       jsonb not null default '{"theme":"cream","font":"round","frame":"none","acc":null}',
  pages      jsonb not null default '[]',           -- [{title, blocks[], stickers[]}]，只有老師自己編輯
  updated_at timestamptz not null default now()
);

create table if not exists public.folio_assignments (                    -- 一次派發（保存當下的模板快照）
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.folio_classes on delete cascade,
  title      text not null,
  due        date,
  look       jsonb not null,
  pages      jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists folio_ix2 on public.folio_assignments (class_id);

create table if not exists public.folio_works (                          -- 學生作品；自己做的作品 assignment_id 為 null
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null default auth.uid() references public.folio_profiles on delete cascade,
  assignment_id uuid references public.folio_assignments on delete cascade,
  title         text not null default '我的新作品',
  look          jsonb not null default '{"theme":"cream","font":"round","frame":"none","acc":null}',
  status        text not null default 'doing' check (status in ('todo','doing','submitted','returned','done')),
  feedback      text not null default '',
  submitted_at  timestamptz,
  updated_at    timestamptz not null default now(),
  unique (assignment_id, student_id)                -- 同一份作業每人只有一份，重複派發不會覆蓋
);
create index if not exists folio_ix3 on public.folio_works (student_id);

create table if not exists public.folio_pages (                          -- 作品的頁面；區塊存在 blocks
  id       uuid primary key default gen_random_uuid(),
  work_id  uuid not null references public.folio_works on delete cascade,
  sort     int  not null default 0,
  title    text not null default '',
  -- 區塊：{id, type: head|text|image, w: full|half, box, size, align, text, hint, src, cap}
  blocks   jsonb not null default '[]' check (jsonb_typeof(blocks) = 'array' and pg_column_size(blocks) < 200000),
  -- 貼紙：{id, k, on: 附著的區塊 id 或 "head", x, y, s, r}
  stickers jsonb not null default '[]' check (jsonb_typeof(stickers) = 'array'),
  version  int  not null default 1                  -- 平板和電腦同時開時，避免舊畫面蓋掉新內容
);
create index if not exists folio_ix4 on public.folio_pages (work_id, sort);

create table if not exists public.folio_assets (                         -- 圖片紀錄；檔案在 storage 的 folio-photos
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references public.folio_profiles on delete cascade,
  path       text not null unique,                  -- {owner_id}/{asset_id}.jpg，縮圖為 {asset_id}_s.jpg
  bytes      int  not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists folio_ix5 on public.folio_assets (owner_id);

-- ───────── 權限判斷（security definer，避免 RLS 互相遞迴）─────────
create or replace function public.folio_is_teacher() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.folio_profiles where id = auth.uid() and role = 'teacher') $$;

create or replace function public.folio_owns_class(c uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.folio_classes where id = c and teacher_id = auth.uid()) $$;

create or replace function public.folio_in_class(c uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.folio_class_members where class_id = c and student_id = auth.uid()) $$;

create or replace function public.folio_teaches(s uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.folio_class_members m join public.folio_classes c on c.id = m.class_id where m.student_id = s and c.teacher_id = auth.uid()) $$;

create or replace function public.folio_taught_by(t uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.folio_class_members m join public.folio_classes c on c.id = m.class_id where m.student_id = auth.uid() and c.teacher_id = t) $$;

create or replace function public.folio_can_edit_work(w uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.folio_works where id = w and student_id = auth.uid() and status in ('todo','doing','returned')) $$;

create or replace function public.folio_can_review_work(w uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.folio_works k join public.folio_assignments a on a.id = k.assignment_id join public.folio_classes c on c.id = a.class_id where k.id = w and c.teacher_id = auth.uid()) $$;

create or replace function public.folio_can_view_work(w uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.folio_works where id = w and student_id = auth.uid()) or public.folio_can_review_work(w) $$;

create or replace function public.folio_can_see_photo(p text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare o uuid;
begin                                               -- 路徑第一層是擁有者 id
  if p !~ '^[0-9a-f-]{36}/' then return false; end if;
  o := split_part(p, '/', 1)::uuid;
  return o = auth.uid() or public.folio_teaches(o) or public.folio_taught_by(o);   -- 本人／任課老師／學生看老師放在模板的圖
end $$;

-- ───────── 列級權限 RLS ─────────
do $$ declare r record; begin                       -- 重跑這份 SQL 時，先清掉舊的權限規則再建立
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename like 'folio\_%' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;
alter table public.folio_profiles      enable row level security;
alter table public.folio_classes       enable row level security;
alter table public.folio_class_members enable row level security;
alter table public.folio_templates     enable row level security;
alter table public.folio_assignments   enable row level security;
alter table public.folio_works         enable row level security;
alter table public.folio_pages         enable row level security;
alter table public.folio_assets        enable row level security;

create policy p1 on public.folio_profiles for select to authenticated using (id = auth.uid() or public.folio_teaches(id) or public.folio_taught_by(id));
create policy c1 on public.folio_classes for select to authenticated using (teacher_id = auth.uid() or public.folio_in_class(id));
create policy c2 on public.folio_classes for insert to authenticated with check (teacher_id = auth.uid() and public.folio_is_teacher());
create policy c3 on public.folio_classes for update to authenticated using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
create policy c4 on public.folio_classes for delete to authenticated using (teacher_id = auth.uid());
create policy m1 on public.folio_class_members for select to authenticated using (student_id = auth.uid() or public.folio_owns_class(class_id));
create policy m2 on public.folio_class_members for delete to authenticated using (public.folio_owns_class(class_id));
create policy t1 on public.folio_templates for all to authenticated using (teacher_id = auth.uid()) with check (teacher_id = auth.uid() and public.folio_is_teacher());
create policy a1 on public.folio_assignments for select to authenticated using (public.folio_owns_class(class_id) or public.folio_in_class(class_id));
create policy a2 on public.folio_assignments for delete to authenticated using (public.folio_owns_class(class_id));
create policy w1 on public.folio_works for select to authenticated using (student_id = auth.uid() or public.folio_can_review_work(id));
create policy w2 on public.folio_works for insert to authenticated with check (student_id = auth.uid() and assignment_id is null);
create policy w3 on public.folio_works for update to authenticated using (student_id = auth.uid() and status in ('todo','doing','returned')) with check (student_id = auth.uid());
create policy w4 on public.folio_works for delete to authenticated using (student_id = auth.uid() and assignment_id is null);
create policy g1 on public.folio_pages for select to authenticated using (public.folio_can_view_work(work_id));
create policy g2 on public.folio_pages for insert to authenticated with check (public.folio_can_edit_work(work_id));
create policy g3 on public.folio_pages for update to authenticated using (public.folio_can_edit_work(work_id)) with check (public.folio_can_edit_work(work_id));
create policy g4 on public.folio_pages for delete to authenticated using (public.folio_can_edit_work(work_id));
create policy s1 on public.folio_assets for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy s2 on public.folio_assets for select to authenticated using (public.folio_teaches(owner_id));

-- 欄位級權限：學生改不到自己的狀態、評語、角色
do $$ declare t text; begin                         -- 先收回 Supabase 的預設權限，再逐項開放
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'folio\_%' loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant insert (name, join_open), update (name, join_open), delete on public.folio_classes to authenticated;
grant delete on public.folio_class_members, public.folio_assignments, public.folio_works, public.folio_pages, public.folio_assets, public.folio_templates to authenticated;
grant insert (title, look, pages), update (title, look, pages, updated_at) on public.folio_templates to authenticated;
grant insert (title, look), update (title, look) on public.folio_works to authenticated;
grant insert (id, work_id, sort, title, blocks, stickers), update (sort) on public.folio_pages to authenticated;  -- 內容一律走 save_page
grant insert (path, bytes) on public.folio_assets to authenticated;

-- ───────── 觸發器：產生不易看錯的班級代碼（沒有 0 O 1 I L）─────────
create or replace function public.folio_set_code() returns trigger language plpgsql security definer set search_path = '' as $$
declare s constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; k text;
begin
  loop
    select string_agg(substr(s, 1 + floor(random() * length(s))::int, 1), '') into k from generate_series(1, 6);
    exit when not exists (select 1 from public.folio_classes where code = k);
  end loop;
  new.code := k; return new;
end $$;
create or replace trigger folio_set_code before insert on public.folio_classes for each row execute function public.folio_set_code();

-- ───────── 內部函式：發一份獨立副本 ─────────
create or replace function public.folio__issue(aid uuid, sid uuid) returns void language plpgsql security definer set search_path = '' as $$
declare a public.folio_assignments; w uuid;
begin
  select * into a from public.folio_assignments where id = aid;
  insert into public.folio_works (student_id, assignment_id, title, look, status) values (sid, aid, a.title, a.look, 'todo')
    on conflict (assignment_id, student_id) do nothing returning id into w;
  if w is null then return; end if;                 -- 已經有了就不動它
  insert into public.folio_pages (work_id, sort, title, blocks, stickers)
    select w, p.i, coalesce(p.v->>'title', ''), coalesce(p.v->'blocks', '[]'), coalesce(p.v->'stickers', '[]')
    from jsonb_array_elements(a.pages) with ordinality p(v, i);
end $$;

-- ───────── 前端呼叫的 RPC ─────────
create or replace function public.folio_ensure_profile() returns public.folio_profiles language plpgsql security definer set search_path = '' as $$
declare r public.folio_profiles; j jsonb; u text;
begin                                               -- 每次登入呼叫；第一次會建立個人資料
  if auth.uid() is null then raise exception '請先登入'; end if;
  select * into r from public.folio_profiles where id = auth.uid();
  if found then return r; end if;
  if to_regclass('public.profiles') is not null then     -- 和你其他網站共用專案時，沿用那邊的姓名與身分
    execute 'select to_jsonb(p) from public.profiles p where p.id = $1' into j using auth.uid();
  end if;
  select split_part(email, '@', 1) into u from auth.users where id = auth.uid();
  insert into public.folio_profiles (id, username, name, role) values (auth.uid(), coalesce(u, ''),
    left(coalesce(nullif(trim(j->>'display_name'), ''), nullif(trim(j->>'name'), ''), nullif(u, ''), '新同學'), 30),
    case when j->>'role' in ('teacher', 'admin') then 'teacher' else 'student' end) returning * into r;
  return r;
end $$;

-- 建立一個登入帳號（內部使用）
create or replace function public.folio__new_user(p_username text, p_password text, p_name text, p_domain text, p_by uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid := gen_random_uuid(); u text := lower(trim(p_username)); e text;
begin
  if u !~ '^[a-z0-9._-]{3,30}$' then raise exception '帳號「%」只能用 3–30 個英文字母、數字、點、底線或減號', p_username; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception '密碼至少要 6 個字'; end if;
  if p_domain !~ '^[a-z0-9.-]+$' then raise exception '登入網域不正確'; end if;
  e := u || '@' || p_domain;
  if exists (select 1 from auth.users where email = e) then raise exception '帳號「%」已經有人使用', u; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current, phone_change, phone_change_token, reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000', v, 'authenticated', 'authenticated', e, extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('display_name', trim(p_name)), now(), now(), '', '', '', '', '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v, v::text, jsonb_build_object('sub', v::text, 'email', e, 'email_verified', true), 'email', now(), now(), now());
  insert into public.folio_profiles (id, username, name, role, created_by) values (v, u, left(trim(p_name), 30), 'student', p_by)
    on conflict (id) do update set username = excluded.username, name = excluded.name, created_by = excluded.created_by;
  return v;
end $$;

-- 老師一次建立多位學生並加入班級：帳號為 開頭＋流水號（c503 → c50301、c50302…）
create or replace function public.folio_create_students(p_class uuid, p_prefix text, p_names text[], p_password text, p_domain text)
returns table (username text, name text) language plpgsql security definer set search_path = '' as $$
declare n text; k int := 0; u text; v uuid;
begin
  if not public.folio_owns_class(p_class) then raise exception '這不是你的班級'; end if;
  if coalesce(array_length(p_names, 1), 0) not between 1 and 60 then raise exception '一次請建立 1–60 位學生'; end if;
  foreach n in array p_names loop
    loop k := k + 1; u := lower(trim(p_prefix)) || lpad(k::text, 2, '0'); exit when k > 98 or not exists (select 1 from auth.users where email = u || '@' || p_domain); end loop;
    v := public.folio__new_user(u, p_password, n, p_domain, auth.uid());
    insert into public.folio_class_members (class_id, student_id) values (p_class, v);
    perform public.folio__issue(a.id, v) from public.folio_assignments a where a.class_id = p_class;
    username := u; name := trim(n); return next;
  end loop;
end $$;

create or replace function public.folio_reset_password(p_student uuid, p_password text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.folio_is_teacher() or not exists (select 1 from public.folio_profiles where id = p_student and role = 'student' and created_by = auth.uid()) then raise exception '只能重設自己建立的學生帳號'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception '密碼至少要 6 個字'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = p_student;
end $$;

-- 建立老師帳號：只能在 SQL Editor 執行。帳號已存在時，只把他設為老師，不改密碼
create or replace function public.folio_create_teacher(p_username text, p_name text, p_password text, p_domain text default 'tqc.local') returns text
language plpgsql security definer set search_path = '' as $$
declare v uuid; e text := lower(trim(p_username)) || case when p_username like '%@%' then '' else '@' || p_domain end;
begin
  select id into v from auth.users where email = e;
  if v is null then
    v := public.folio__new_user(p_username, p_password, p_name, p_domain, null);
  else
    insert into public.folio_profiles (id, username, name) values (v, split_part(e, '@', 1), p_name) on conflict (id) do update set name = excluded.name;
  end if;
  update public.folio_profiles set role = 'teacher' where id = v;
  return '完成：' || split_part(e, '@', 1) || ' 已是老師';
end $$;

create or replace function public.folio_join_class(p_code text) returns uuid language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  if not exists (select 1 from public.folio_profiles where id = auth.uid() and role = 'student') then raise exception '只有學生可以加入班級'; end if;
  select id into c from public.folio_classes where code = upper(trim(p_code)) and join_open;
  if c is null then raise exception '找不到這個代碼'; end if;
  insert into public.folio_class_members values (c, auth.uid()) on conflict do nothing;
  perform public.folio__issue(id, auth.uid()) from public.folio_assignments where class_id = c;     -- 晚加入也補發
  return c;
end $$;

create or replace function public.folio_dispatch_template(p_template uuid, p_class uuid, p_title text, p_due date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a uuid;
begin
  if not public.folio_owns_class(p_class) then raise exception '這不是你的班級'; end if;
  insert into public.folio_assignments (class_id, title, due, look, pages)
    select p_class, p_title, p_due, look, pages from public.folio_templates where id = p_template and teacher_id = auth.uid() returning id into a;
  if a is null then raise exception '找不到模板'; end if;
  perform public.folio__issue(a, student_id) from public.folio_class_members where class_id = p_class;
  return a;                                         -- 整個函式是一筆交易：不會只發到一半
end $$;

create or replace function public.folio_save_page(p_id uuid, p_version int, p_title text, p_blocks jsonb, p_stickers jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare v int; w uuid;
begin
  select work_id into w from public.folio_pages where id = p_id;
  if w is null or not public.folio_can_edit_work(w) then raise exception '現在不能編輯這份作品'; end if;
  update public.folio_pages set title = p_title, blocks = p_blocks, stickers = p_stickers, version = version + 1
    where id = p_id and version = p_version returning version into v;
  if v is null then raise exception 'version_conflict'; end if;                       -- 前端收到後重新載入
  update public.folio_works set updated_at = now(), status = case status when 'todo' then 'doing' else status end where id = w;
  return v;
end $$;

create or replace function public.folio_submit_work(p_work uuid, p_undo boolean default false) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_undo then update public.folio_works set status = 'doing', submitted_at = null where id = p_work and student_id = auth.uid() and status = 'submitted';
  else update public.folio_works set status = 'submitted', submitted_at = now() where id = p_work and student_id = auth.uid() and assignment_id is not null and status in ('todo','doing','returned'); end if;
  if not found then raise exception '這份作品現在不能這樣做'; end if;
end $$;

create or replace function public.folio_review_work(p_work uuid, p_status text, p_feedback text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.folio_can_review_work(p_work) then raise exception '這不是你班上的作品'; end if;
  if p_status is not null and p_status not in ('done','returned') then raise exception '狀態不正確'; end if;
  update public.folio_works set feedback = coalesce(p_feedback, ''), status = coalesce(p_status, status) where id = p_work;
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'folio\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.proname not in ('folio__issue', 'folio__new_user', 'folio_set_code', 'folio_create_teacher') then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

-- ───────── 圖片儲存：不公開的 bucket ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('folio-photos', 'folio-photos', false, 1048576, array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
drop policy if exists folio_put on storage.objects;
drop policy if exists folio_del on storage.objects;
drop policy if exists folio_get on storage.objects;
create policy folio_put on storage.objects for insert to authenticated with check (bucket_id = 'folio-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy folio_del on storage.objects for delete to authenticated using (bucket_id = 'folio-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy folio_get on storage.objects for select to authenticated using (bucket_id = 'folio-photos' and public.folio_can_see_photo(name));

commit;
notify pgrst, 'reload schema';
select '拾頁作品集：資料庫設定完成' as 結果;
