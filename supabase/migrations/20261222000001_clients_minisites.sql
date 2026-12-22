-- =====================================================================
-- clients-minisites: Multi-Tenant Backend (Supabase Postgres)
-- Tenants iniciais: 'tattoo-schedule' e 'barber-schedule'
-- Segurança: RLS estrito em TODAS as tabelas, TO anon/authenticated
-- (sem auth.role(), sem user_metadata, WITH CHECK em UPDATE,
--  SECURITY INVOKER, sem PII exposta ao papel anon).
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Tenants (cada minisite / cliente isolado por slug)
create table if not exists public.minisite_tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text not null check (char_length(name) between 2 and 120),
  category text not null check (category in ('tattoo', 'barber', 'other')),
  accent_hex text not null default '#38bdf8' check (accent_hex ~ '^#[0-9a-fA-F]{6}$'),
  booking_enabled boolean not null default true,
  working_hours_json jsonb not null default '{"start":"09:00","end":"20:00","days":[1,2,3,4,5,6],"slot_min":30}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Vínculo usuário -> tenant (autorização multi-tenant real)
create table if not exists public.minisite_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.minisite_tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner', 'admin', 'viewer')),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

-- 3. Leads / Pré-agendamentos (tattoo-schedule e barber-schedule)
create table if not exists public.minisite_leads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.minisite_tenants(id) on delete cascade,
  tenant_slug text not null check (tenant_slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text not null check (char_length(name) between 2 and 120),
  phone text not null check (char_length(phone) between 8 and 32),
  email text check (email is null or char_length(email) <= 160),
  service_name text not null default '' check (char_length(service_name) <= 160),
  notes text not null default '' check (char_length(notes) <= 2000),
  preferred_date date,
  preferred_time text check (preferred_time is null or preferred_time ~ '^\d{2}:\d{2}$'),
  status text not null default 'new' check (status in ('new', 'confirmed', 'completed', 'cancelled')),
  source text not null default 'minisite' check (char_length(source) <= 80),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Agendamentos estruturados (Booking Glass Page)
create table if not exists public.minisite_bookings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.minisite_tenants(id) on delete cascade,
  tenant_slug text not null check (tenant_slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  guest_name text not null check (char_length(guest_name) between 2 and 120),
  guest_phone text not null check (char_length(guest_phone) between 8 and 32),
  guest_email text check (guest_email is null or char_length(guest_email) <= 160),
  service_name text not null default 'Atendimento' check (char_length(service_name) <= 160),
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  notes text not null default '' check (char_length(notes) <= 1500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at)
);

-- Índices para consultas rápidas por tenant/data
create index if not exists idx_minisite_leads_tenant_created on public.minisite_leads (tenant_id, created_at desc);
create index if not exists idx_minisite_bookings_tenant_start on public.minisite_bookings (tenant_id, start_at asc);
create index if not exists idx_minisite_members_user on public.minisite_members (user_id, tenant_id);

-- Trigger updated_at (SECURITY INVOKER)
create or replace function public.set_minisite_updated_at()
returns trigger
language plpgsql
security invoker
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_minisite_tenants_updated on public.minisite_tenants;
create trigger trg_minisite_tenants_updated before update on public.minisite_tenants
  for each row execute function public.set_minisite_updated_at();

drop trigger if exists trg_minisite_leads_updated on public.minisite_leads;
create trigger trg_minisite_leads_updated before update on public.minisite_leads
  for each row execute function public.set_minisite_updated_at();

drop trigger if exists trg_minisite_bookings_updated on public.minisite_bookings;
create trigger trg_minisite_bookings_updated before update on public.minisite_bookings
  for each row execute function public.set_minisite_updated_at();

-- Helper: garante consistência entre tenant_id e tenant_slug no INSERT/UPDATE
create or replace function public.sync_minisite_tenant_slug()
returns trigger
language plpgsql
security invoker
as $$
declare
  v_slug text;
begin
  select t.slug into v_slug from public.minisite_tenants t where t.id = new.tenant_id and t.is_active = true;
  if v_slug is null then
    raise exception 'INVALID_OR_INACTIVE_TENANT';
  end if;
  new.tenant_slug = v_slug;
  return new;
end;
$$;

drop trigger if exists trg_minisite_leads_tenant_slug on public.minisite_leads;
create trigger trg_minisite_leads_tenant_slug before insert or update on public.minisite_leads
  for each row execute function public.sync_minisite_tenant_slug();

drop trigger if exists trg_minisite_bookings_tenant_slug on public.minisite_bookings;
create trigger trg_minisite_bookings_tenant_slug before insert or update on public.minisite_bookings
  for each row execute function public.sync_minisite_tenant_slug();

-- Enable RLS em todas as tabelas
alter table public.minisite_tenants enable row level security;
alter table public.minisite_members enable row level security;
alter table public.minisite_leads enable row level security;
alter table public.minisite_bookings enable row level security;

-- Explicit grants (Data API)
grant select on public.minisite_tenants to anon, authenticated;
grant insert on public.minisite_leads to anon, authenticated;
grant insert on public.minisite_bookings to anon, authenticated;
grant select, update, delete on public.minisite_leads to authenticated;
grant select, update, delete on public.minisite_bookings to authenticated;
grant select on public.minisite_members to authenticated;
grant update on public.minisite_tenants to authenticated;

-- Helper predicates via inline EXISTS (zero SECURITY DEFINER, zero user_metadata)
-- Políticas: minisite_tenants
drop policy if exists tenants_public_read on public.minisite_tenants;
create policy tenants_public_read on public.minisite_tenants
  for select to anon, authenticated
  using (is_active = true);

drop policy if exists tenants_admin_update on public.minisite_tenants;
create policy tenants_admin_update on public.minisite_tenants
  for update to authenticated
  using (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_tenants.id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  )
  with check (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_tenants.id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  );

-- Políticas: minisite_members
drop policy if exists members_read_own on public.minisite_members;
create policy members_read_own on public.minisite_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
  );

-- Políticas: minisite_leads (anon só faz INSERT em tenant ativo; zero leitura pública)
drop policy if exists leads_public_insert on public.minisite_leads;
create policy leads_public_insert on public.minisite_leads
  for insert to anon, authenticated
  with check (
    exists (
      select 1 from public.minisite_tenants t
      where t.id = minisite_leads.tenant_id and t.is_active = true
    )
  );

drop policy if exists leads_member_select on public.minisite_leads;
create policy leads_member_select on public.minisite_leads
  for select to authenticated
  using (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_leads.tenant_id
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists leads_member_update on public.minisite_leads;
create policy leads_member_update on public.minisite_leads
  for update to authenticated
  using (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_leads.tenant_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  )
  with check (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_leads.tenant_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  );

drop policy if exists leads_member_delete on public.minisite_leads;
create policy leads_member_delete on public.minisite_leads
  for delete to authenticated
  using (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_leads.tenant_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  );

-- Políticas: minisite_bookings (mesmo isolamento estrito)
drop policy if exists bookings_public_insert on public.minisite_bookings;
create policy bookings_public_insert on public.minisite_bookings
  for insert to anon, authenticated
  with check (
    exists (
      select 1 from public.minisite_tenants t
      where t.id = minisite_bookings.tenant_id
        and t.is_active = true
        and t.booking_enabled = true
    )
  );

drop policy if exists bookings_member_select on public.minisite_bookings;
create policy bookings_member_select on public.minisite_bookings
  for select to authenticated
  using (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_bookings.tenant_id
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists bookings_member_update on public.minisite_bookings;
create policy bookings_member_update on public.minisite_bookings
  for update to authenticated
  using (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_bookings.tenant_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  )
  with check (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_bookings.tenant_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  );

drop policy if exists bookings_member_delete on public.minisite_bookings;
create policy bookings_member_delete on public.minisite_bookings
  for delete to authenticated
  using (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'super_admin'
    or exists (
      select 1 from public.minisite_members m
      where m.tenant_id = minisite_bookings.tenant_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'admin')
    )
  );

-- Seed inicial dos 2 clientes isolados
insert into public.minisite_tenants (slug, name, category, accent_hex, booking_enabled, working_hours_json, metadata)
values
  (
    'tattoo-schedule',
    'Ink Studio · Tattoo Schedule',
    'tattoo',
    '#ff1e27',
    true,
    '{"start":"10:00","end":"20:00","days":[1,2,3,4,5,6],"slot_min":60}'::jsonb,
    '{"site_url":"https://tatuador-studio-pro-schedule.vercel.app/","has_payment":true}'::jsonb
  ),
  (
    'barber-schedule',
    'Barber Studio · Schedule',
    'barber',
    '#f59e0b',
    true,
    '{"start":"09:00","end":"20:00","days":[2,3,4,5,6],"slot_min":30}'::jsonb,
    '{"site_url":"https://barber-studio-schedule.vercel.app/","has_payment":false,"has_chat":false}'::jsonb
  )
on conflict (slug) do nothing;
