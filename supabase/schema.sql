create extension if not exists pgcrypto;

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null default 'student' check (role in ('mentor','student')),
  created_at timestamptz default now()
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references profiles(id),
  student_id uuid references profiles(id),
  title text not null,
  language text not null default 'javascript',
  status text not null default 'scheduled' check (status in ('scheduled','active','ended')),
  created_at timestamptz default now(),
  started_at timestamptz,
  ended_at timestamptz
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  sender_id uuid not null references profiles(id),
  content text not null,
  created_at timestamptz default now()
);

create table code_snapshots (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  code text not null,
  language text,
  created_at timestamptz default now()
);

alter table profiles enable row level security;
alter table sessions enable row level security;
alter table messages enable row level security;
alter table code_snapshots enable row level security;

create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'User'),
    case when new.raw_user_meta_data->>'role' = 'mentor' then 'mentor' else 'student' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function handle_new_user();