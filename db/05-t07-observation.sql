create table public.t07_observations(user_id uuid primary key references public.t07_users(id) on delete cascade,started_at timestamptz not null default now(),start_date date not null default ((now() at time zone 'Asia/Seoul')::date),days jsonb not null default '[]'::jsonb,rule_change jsonb);
alter table public.t07_observations enable row level security;
revoke all on public.t07_observations from public,anon,authenticated;
grant select,insert,update,delete on public.t07_observations to service_role;