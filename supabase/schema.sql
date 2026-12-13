-- کتابخانه مردمی ایران | Supabase schema
-- اجرا در Supabase SQL Editor با حساب مالک پروژه

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text unique,
  role text not null default 'member' check (role in ('member','manager','admin')),
  created_at timestamptz not null default now()
);

-- ساخت خودکار پروفایل هنگام ایجاد حساب احراز هویت‌شده
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.phone,
    'member'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text,
  category text,
  description text,
  cover_url text,
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id),
  book_id uuid not null references public.books(id),
  status text not null default 'pending' check (status in ('pending','approved','borrowed','returned','rejected')),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  borrowed_at timestamptz,
  due_date date,
  returned_at timestamptz
);

create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_url text not null,
  media_type text not null check (media_type in ('image','video','audio')),
  published boolean not null default false,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create or replace function public.is_library_manager()
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('manager','admin')
  );
$$;

alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.loans enable row level security;
alter table public.news enable row level security;
alter table public.media enable row level security;

-- اعضا فقط پروفایل خودشان را می‌بینند؛ مدیران همه پروفایل‌ها را می‌بینند.
create policy "profile select own or manager" on public.profiles for select
using (id = auth.uid() or public.is_library_manager());
create policy "profile insert self" on public.profiles for insert
with check (id = auth.uid() and role = 'member');
-- اعضا اجازه تغییر نقش یا شماره/پروفایل حساس را از مرورگر ندارند.
-- تغییر پروفایل و نقش فقط توسط مدیران مجاز است.
create policy "managers update profiles" on public.profiles for update
using (public.is_library_manager())
with check (public.is_library_manager());

create policy "books visible to everyone" on public.books for select using (true);
create policy "managers manage books" on public.books for all
using (public.is_library_manager()) with check (public.is_library_manager());

create policy "member sees own loans or manager all" on public.loans for select
using (member_id = auth.uid() or public.is_library_manager());
create policy "member requests own loan" on public.loans for insert
with check (member_id = auth.uid() and status = 'pending');
create policy "managers update loans" on public.loans for update
using (public.is_library_manager()) with check (public.is_library_manager());

create policy "published news public" on public.news for select
using (published = true or public.is_library_manager());
create policy "managers manage news" on public.news for all
using (public.is_library_manager()) with check (public.is_library_manager());

create policy "published media public" on public.media for select
using (published = true or public.is_library_manager());
create policy "managers manage media" on public.media for all
using (public.is_library_manager()) with check (public.is_library_manager());

-- Storage bucket برای فایل‌های چندرسانه‌ای
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('library-media', 'library-media', true, 104857600,
  array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp3','audio/wav','video/mp4','video/webm'])
on conflict (id) do nothing;

create policy "public can view library media" on storage.objects for select
using (bucket_id = 'library-media');
create policy "managers upload library media" on storage.objects for insert
with check (bucket_id = 'library-media' and public.is_library_manager());
create policy "managers update library media" on storage.objects for update
using (bucket_id = 'library-media' and public.is_library_manager())
with check (bucket_id = 'library-media' and public.is_library_manager());
create policy "managers delete library media" on storage.objects for delete
using (bucket_id = 'library-media' and public.is_library_manager());

-- مهم: بعد از ساخت حساب مدیر اول، نقش آن را فقط از SQL Editor تغییر دهید:
-- update public.profiles set role = 'admin' where phone = '09xxxxxxxxx';
-- برای مدیران بعدی:
-- update public.profiles set role = 'manager' where phone = '09xxxxxxxxx';
