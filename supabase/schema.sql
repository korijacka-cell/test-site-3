-- Stitchboard for Bud's Embroidery: Supabase schema (live build).
-- The demo keeps the same shapes in the browser (js/store.js). Swap the Adapter there for these tables.

create type stage as enum ('intake','art','proof','approved','production','qc','ready','done');
create type staff_role as enum ('front_desk','art','screen','dtf','embroidery','vinyl','owner');
create type deco_method as enum ('screen','dtf','embroidery','vinyl');
create type task_status as enum ('todo','running','done');

create table staff (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  role staff_role not null default 'front_desk',
  created_at timestamptz default now()
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  org text,                    -- 'N/A' allowed
  phone text not null,
  email text,                  -- 'N/A' allowed
  contact_pref text not null,  -- Text, Email, Text + email, In person
  created_at timestamptz default now()
);

create sequence job_number start 1050;
create table jobs (
  id text primary key default ('BE-' || nextval('job_number')),
  customer_id uuid not null references customers,
  stage stage not null default 'intake',
  version int not null default 1,
  source text not null,        -- Walk-in, Phone, Email, Website quote, Repeat customer
  due date not null,
  rush boolean not null default false,
  fulfillment text not null,
  terms text not null,
  deposit text not null,       -- Received, Not yet, Waived
  po text not null,            -- 'N/A' allowed
  approver text not null,
  notes text not null,         -- 'N/A' allowed
  checklist jsonb not null default '{}',
  created_by uuid references staff,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table items (
  id uuid primary key default gen_random_uuid(),
  job_id text not null references jobs on delete cascade,
  position int not null,
  garment text not null,       -- tee, polo, hoodie, shorts, hat
  style text not null,
  color_name text not null,
  color_hex text not null,
  color2_hex text,
  fabric text not null,
  sizes jsonb not null,        -- {"S":5,"M":5,...} every size required, 0 allowed
  unit_price numeric(8,2),     -- null = price sheet
  snapshots jsonb              -- storage paths for front / back / 3-4 renders
);

create table assets (
  id uuid primary key default gen_random_uuid(),
  job_id text references jobs on delete cascade,
  kind text not null default 'art',  -- art (cleaned logo) or mockup (Adobe upload)
  path text not null,                -- Supabase Storage path
  width int, height int, name text,
  created_at timestamptz default now()
);

create table print_locations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items on delete cascade,
  zone text not null,          -- lc, ff, fb, ll, fc, ba ...
  surface text not null,       -- front, back, crown
  x numeric not null, y numeric not null,   -- inches from garment center
  width_in numeric not null, rotation numeric not null default 0,
  kind text not null,          -- image or text
  asset_id uuid references assets,
  text_props jsonb,            -- text, font, size, arc, fill, outline
  method deco_method not null,
  print_type text not null,
  color_count int not null,
  colors text not null,
  underbase text not null,     -- Yes, No, N/A
  placement text not null,
  notes text not null
);

create table approvals (
  id uuid primary key default gen_random_uuid(),
  job_id text not null references jobs on delete cascade,
  version int not null,
  status text not null,        -- approved or changes
  signed_name text not null,
  initials text,
  comment text,
  token uuid not null default gen_random_uuid(),  -- the customer's proof link
  created_at timestamptz default now()
);

create table production_tasks (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references print_locations on delete cascade,
  job_id text not null references jobs on delete cascade,
  dept deco_method not null,
  status task_status not null default 'todo',
  updated_by uuid references staff,
  updated_at timestamptz default now()
);

create table job_events (
  id bigint generated always as identity primary key,
  job_id text not null references jobs on delete cascade,
  who text not null,
  action text not null,
  note text,
  created_at timestamptz default now()
);

-- Row level security: staff see everything; customers only reach their proof through an edge function using approvals.token.
alter table jobs enable row level security;
alter table items enable row level security;
alter table print_locations enable row level security;
alter table approvals enable row level security;
alter table production_tasks enable row level security;
alter table job_events enable row level security;
alter table customers enable row level security;
alter table assets enable row level security;

create policy staff_all_jobs on jobs for all using (exists (select 1 from staff where id = auth.uid()));
create policy staff_all_items on items for all using (exists (select 1 from staff where id = auth.uid()));
create policy staff_all_locations on print_locations for all using (exists (select 1 from staff where id = auth.uid()));
create policy staff_all_approvals on approvals for all using (exists (select 1 from staff where id = auth.uid()));
create policy staff_all_tasks on production_tasks for all using (exists (select 1 from staff where id = auth.uid()));
create policy staff_all_events on job_events for all using (exists (select 1 from staff where id = auth.uid()));
create policy staff_all_customers on customers for all using (exists (select 1 from staff where id = auth.uid()));
create policy staff_all_assets on assets for all using (exists (select 1 from staff where id = auth.uid()));

-- Approved jobs are locked: block edits to print locations unless the job is back in intake or art.
create or replace function lock_after_approval() returns trigger language plpgsql as $$
begin
  if (select stage from jobs j join items i on i.job_id = j.id where i.id = coalesce(new.item_id, old.item_id)) not in ('intake','art') then
    raise exception 'This job is approved and locked. Request a revision first.';
  end if;
  return coalesce(new, old);
end $$;
create trigger print_locations_lock before insert or update or delete on print_locations for each row execute function lock_after_approval();
