-- همس | Hams Chat — قاعدة بيانات Supabase
-- الجداول دي اتعملت فعلاً في المشروع الحالي (rwxfdtlsllzdgxrujcsb).
-- لو بتعمل مشروع جديد: شغّل الملف ده كله في Supabase Dashboard ← SQL Editor.

create extension if not exists pgcrypto;

-- البروفايلات: اليوزرنيم فريد (unique) وصغير دايماً، ومن غير أي صورة
create table if not exists public.hams_profiles (
  id uuid primary key,
  username text not null unique
    check (username = lower(username) and username ~ '^[a-z0-9_.]{3,20}$'),
  bio text not null default '' check (char_length(bio) <= 120),
  last_seen_at timestamptz not null default now(),
  hide_last_seen boolean not null default false,
  created_at timestamptz not null default now()
);

-- طلبات الصداقة والأصدقاء
create table if not exists public.hams_friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.hams_profiles(id) on delete cascade,
  addressee_id uuid not null references public.hams_profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','accepted','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);
-- منع الطلب المكرر بالعكس (أنت بعتلي وأنا بعتلك)
create unique index if not exists hams_friendships_pair_uq
  on public.hams_friendships
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

-- الرسايل (نص بس)
create table if not exists public.hams_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.hams_profiles(id) on delete cascade,
  receiver_id uuid not null references public.hams_profiles(id) on delete cascade,
  body text not null check (deleted_for_all or (char_length(body) between 1 and 4000)),
  read_at timestamptz,
  deleted_for_all boolean not null default false,
  deleted_for uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index if not exists hams_messages_pair_idx
  on public.hams_messages (sender_id, receiver_id, created_at desc);
create index if not exists hams_profiles_username_idx
  on public.hams_profiles (lower(username));

-- الأمان (RLS)
alter table public.hams_profiles enable row level security;
alter table public.hams_friendships enable row level security;
alter table public.hams_messages enable row level security;

drop policy if exists hams_profiles_select on public.hams_profiles;
create policy hams_profiles_select on public.hams_profiles
  for select to authenticated using (true);

drop policy if exists hams_profiles_insert on public.hams_profiles;
create policy hams_profiles_insert on public.hams_profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists hams_profiles_update on public.hams_profiles;
create policy hams_profiles_update on public.hams_profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists hams_friendships_select on public.hams_friendships;
create policy hams_friendships_select on public.hams_friendships
  for select to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists hams_friendships_insert on public.hams_friendships;
create policy hams_friendships_insert on public.hams_friendships
  for insert to authenticated with check (auth.uid() = requester_id);

drop policy if exists hams_friendships_update on public.hams_friendships;
create policy hams_friendships_update on public.hams_friendships
  for update to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id)
  with check (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists hams_friendships_delete on public.hams_friendships;
create policy hams_friendships_delete on public.hams_friendships
  for delete to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists hams_messages_select on public.hams_messages;
create policy hams_messages_select on public.hams_messages
  for select to authenticated
  using ((auth.uid() = sender_id or auth.uid() = receiver_id)
         and not (auth.uid() = any(deleted_for)));

drop policy if exists hams_messages_insert on public.hams_messages;
create policy hams_messages_insert on public.hams_messages
  for insert to authenticated with check (
    auth.uid() = sender_id and exists (
      select 1 from public.hams_friendships f
      where f.status = 'accepted'
        and ((f.requester_id = sender_id and f.addressee_id = receiver_id)
          or (f.requester_id = receiver_id and f.addressee_id = sender_id))
    )
  );

drop policy if exists hams_messages_update on public.hams_messages;
create policy hams_messages_update on public.hams_messages
  for update to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id)
  with check (auth.uid() = sender_id or auth.uid() = receiver_id);

-- الريال-تايم (الرسايل والصداقة وآخر ظهور لحظة بلحظة)
do $$
begin
  begin alter publication supabase_realtime add table public.hams_profiles;
  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.hams_friendships;
  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.hams_messages;
  exception when duplicate_object then null; end;
end $$;
