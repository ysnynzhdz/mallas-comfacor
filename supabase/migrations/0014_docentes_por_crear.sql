-- 0014 · Lista de docentes por crear (carga masiva desde la Asignación Académica)
-- La lista con nombres y correos se carga directamente en la base de datos (no en el repositorio).
-- Solo el administrador puede verla. Al crear la cuenta se guarda el perfil creado; nada se borra.

create table public.docentes_por_crear (
  id           uuid primary key default gen_random_uuid(),
  full_name    text not null,
  email        text not null unique,
  area_slugs   text[] not null default '{}',
  grades       text not null default '',
  fuente       text not null default 'Asignación Académica 2026',
  profile_id   uuid references public.profiles(id) on delete set null,
  creada_en    timestamptz,
  created_at   timestamptz not null default now()
);

alter table public.docentes_por_crear enable row level security;

create policy "docentes_por_crear: solo administrador"
  on public.docentes_por_crear for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.docentes_por_crear from anon;
