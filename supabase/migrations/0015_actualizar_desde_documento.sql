-- =====================================================================
-- MALLAS COMFACOR · Migración 0015 · Actualizar una malla publicada desde una versión nueva del documento
-- El administrador carga el JSON del importador (data/actualizaciones/*.json). Por cada unidad que cambió
-- se crea una SOLICITUD PENDIENTE (no se publica nada): el administrador la revisa lado a lado y aprueba
-- o rechaza como cualquier otra. La información general del área se actualiza de inmediato y la versión
-- anterior queda guardada en el registro de auditoría.
-- =====================================================================
create or replace function public.update_plan_from_document(p_area_slug text, p_year int, d jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_area uuid; v_year uuid; v_plan public.curriculum_plans; v_proj public.projects; c jsonb; s jsonb;
  v_rows jsonb; v_n int := 0; v_req uuid;
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede actualizar desde un documento.'; end if;
  select id into v_area from public.areas where slug = p_area_slug;
  select id into v_year from public.academic_years where year = p_year;
  select * into v_plan from public.curriculum_plans where area_id = v_area and academic_year_id = v_year and subject_id is null;
  if v_plan.id is null then raise exception 'No hay malla de esta área para la vigencia %.', p_year; end if;
  if v_plan.status not in ('publicada','requiere_actualizacion') then
    raise exception 'La malla no está publicada; use la importación normal.';
  end if;
  if exists (select 1 from public.document_sources where sha256 = d->>'sha256') then
    raise exception 'Esta versión del documento ya fue cargada antes.';
  end if;

  insert into public.document_sources (area_id, academic_year_id, file_name, sha256, size_bytes, file_modified_at, uploaded_by)
  values (v_area, v_year, d->>'file_name', d->>'sha256', nullif(d->>'size_bytes','')::bigint,
          nullif(d->>'file_modified_at','')::timestamptz, v_uid);

  for c in select value from jsonb_array_elements(d->'cambios') loop
    select p.* into v_proj from public.projects p
      join public.grades g on g.id = p.grade_id
      join public.periods pe on pe.id = p.period_id
     where p.plan_id = v_plan.id and g.slug = c->>'g' and pe.number = (c->>'n')::int and p.subject_id is null;
    if v_proj.id is null then raise exception 'No se encontró la unidad % · período %.', c->>'g', c->>'n'; end if;
    if exists (select 1 from public.change_requests where project_id = v_proj.id and status = 'pendiente') then
      raise exception 'Ya hay una solicitud pendiente en %: resuélvala antes de actualizar.', public.project_context(v_proj.id);
    end if;

    -- Las filas conservan su identidad por posición (así la comparación muestra qué cambió en cada fila)
    select coalesce(jsonb_agg(
             case when x.id is not null then jsonb_build_object('id', x.id, 'cells', r.value->'cells')
                  else jsonb_build_object('cells', r.value->'cells') end order by r.ord), '[]'::jsonb)
      into v_rows
      from jsonb_array_elements(c->'snap'->'rows') with ordinality r(value, ord)
      left join (select id, row_number() over (order by position) as pos
                   from public.curriculum_rows where project_id = v_proj.id) x on x.pos = r.ord;
    s := jsonb_set(c->'snap', '{rows}', v_rows);
    perform public.validate_proposal(s);

    insert into public.change_requests (project_id, requested_by, status, base_version_no, proposed, summary, submitted_at)
    values (v_proj.id, v_uid, 'pendiente', v_proj.version_no, s,
            'Actualización desde el documento «' || (d->>'file_name') || '»', now())
    returning id into v_req;
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (v_uid, 'solicitud_desde_documento', 'change_requests', v_req::text,
            jsonb_build_object('proyecto', v_proj.id, 'archivo', d->>'file_name'));
    v_n := v_n + 1;
  end loop;

  if d ? 'general_info' and d->'general_info' is distinct from v_plan.general_info then
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (v_uid, 'informacion_general_actualizada', 'curriculum_plans', v_plan.id::text,
            jsonb_build_object('archivo', d->>'file_name', 'anterior', v_plan.general_info));
    update public.curriculum_plans set general_info = d->'general_info' where id = v_plan.id;
  end if;
  return v_n;
end $$;

revoke execute on function public.update_plan_from_document from public, anon;
grant execute on function public.update_plan_from_document to authenticated;
