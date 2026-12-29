-- People who register on the site, and schools with a vacancy.
create table entries (
  id uuid primary key,
  kind text not null check (kind in ('teacher', 'school')),
  name text not null check (length(name) <= 120),
  email text not null check (length(email) <= 160),
  phone text not null default '' check (length(phone) <= 24),
  subject text not null default '' check (length(subject) <= 120),
  school text not null default '' check (length(school) <= 160),
  applying text not null default '' check (length(applying) <= 200),
  status text not null default 'new' check (status in ('new', 'contacted', 'placed', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index entries_newest on entries (created_at desc, id desc);
create index entries_status on entries (status, created_at desc, id desc);

-- How often an address has sent something lately. Rows expire by themselves.
create table limits (
  key text primary key,
  hits integer not null,
  until timestamptz not null
);
create index limits_until on limits (until);
