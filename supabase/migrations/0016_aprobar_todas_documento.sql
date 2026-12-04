-- =====================================================================
-- MALLAS COMFACOR · Migración 0016 · Aprobar de una vez todas las solicitudes creadas desde un documento
-- Usa la misma aprobación de siempre (una versión nueva por unidad, historial completo).
-- Si una unidad cambió después de crear su solicitud (conflicto), esa se deja pendiente para revisarla aparte.
-- =====================================================================
create or replace function public.approve_requests_from_document(p_summary text, p_notes text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record; v_ok int := 0; v_skip int := 0;
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede aprobar.'; end if;
  if coalesce(p_summary, '') not like 'Actualización desde el documento «%»' then
    raise exception 'Solo se pueden aprobar en bloque las solicitudes creadas desde un documento.';
  end if;
  for r in select id from public.change_requests where status = 'pendiente' and summary = p_summary order by created_at loop
    begin
      perform public.approve_change_request(r.id, coalesce(nullif(p_notes, ''), 'Aprobada en bloque con el documento actualizado'), false);
      v_ok := v_ok + 1;
    exception when others then
      v_skip := v_skip + 1;
    end;
  end loop;
  return jsonb_build_object('aprobadas', v_ok, 'pendientes', v_skip);
end $$;

revoke execute on function public.approve_requests_from_document from public, anon;
grant execute on function public.approve_requests_from_document to authenticated;
