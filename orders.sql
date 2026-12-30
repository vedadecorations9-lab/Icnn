create table if not exists public.veda_orders (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 ordered_on date generated always as ((created_at at time zone 'Australia/Brisbane')::date) stored,
 event_date date not null,
 customer text not null,
 phone text not null,
 details text not null,
 confirmed boolean not null default false,
 paid boolean not null default false
);
alter table public.veda_orders enable row level security;
revoke all on public.veda_orders from anon, authenticated;
grant select, insert, update on public.veda_orders to service_role;
create index if not exists veda_event on public.veda_orders(event_date);
create index if not exists veda_created on public.veda_orders(created_at desc);
