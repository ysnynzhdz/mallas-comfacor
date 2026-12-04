import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { requireAdmin } from "@/lib/auth";
import { contextOf, fecha, listRequests } from "@/lib/requests";
import { ActionForm } from "@/components/ActionForm";
import { aprobarTodasDocumento } from "@/app/actions/actualizaciones";

const MSG: Record<string, string> = { aprobar: "Solicitud aprobada y publicada.", rechazar: "Solicitud rechazada; se notificó al docente." };

export default async function Solicitudes({ searchParams }: { searchParams: Promise<{ hecho?: string; ver?: string; actualizacion?: string; bloque?: string; quedan?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const todas = sp.ver === "todas";
  const list = await listRequests(todas ? {} : { status: ["pendiente"] });
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{todas ? "Todas las solicitudes" : "Solicitudes pendientes de aprobación"}</h1>
        <Link href={todas ? "/admin/solicitudes" : "/admin/solicitudes?ver=todas"} className="btn-secundario">
          {todas ? "Ver solo pendientes" : "Ver todas"}
        </Link>
      </div>
      {sp.actualizacion && (
        <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 font-semibold text-green-800">
          Se crearon {sp.actualizacion} solicitudes desde el documento actualizado. Ábralas una por una, compare y apruebe o rechace.
        </p>
      )}
      {sp.bloque && (
        <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 font-semibold text-green-800">
          Se aprobaron y publicaron {sp.bloque} unidades.
          {Number(sp.quedan) > 0 && ` ${sp.quedan} quedaron pendientes porque la unidad cambió mientras tanto: ábralas y revíselas una por una.`}
        </p>
      )}
      {!todas &&
        Object.entries(
          list.reduce<Record<string, number>>((acc, r) => {
            if (r.summary?.startsWith("Actualización desde el documento «")) acc[r.summary] = (acc[r.summary] ?? 0) + 1;
            return acc;
          }, {}),
        ).map(([summary, n]) => (
          <section key={summary} className="tarjeta mb-4 border-l-4 border-l-naranja">
            <p className="font-bold">{summary}: {n} solicitudes pendientes</p>
            <p className="mb-3 text-sm text-slate-700">
              Puede abrir algunas para revisarlas y luego aprobar todas las demás de una vez. Cada unidad queda publicada y la versión
              anterior se conserva en el historial.
            </p>
            <ActionForm action={aprobarTodasDocumento} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="summary" value={summary} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="confirmo" value="1" className="size-4" /> Revisé los cambios y quiero publicarlos
              </label>
              <button className="btn-primario">Aprobar todas las de este documento ({n})</button>
            </ActionForm>
          </section>
        ))}
      {sp.hecho && MSG[sp.hecho] && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 font-semibold text-green-800">{MSG[sp.hecho]}</p>}
      {list.length === 0 ? (
        <p className="tarjeta text-slate-600">No hay solicitudes {todas ? "" : "pendientes"}.</p>
      ) : (
        <ul className="space-y-3">
          {list.map((r) => {
            const c = contextOf(r);
            return (
              <li key={r.id}>
                <Link href={`/admin/solicitudes/${r.id}`} className="tarjeta block border-l-4 hover:border-tinta-suave" style={{ borderLeftColor: c.color }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">{c.text}</span>
                    <StatusBadge request={r.status} />
                  </div>
                  <p className="text-sm text-slate-600">
                    {r.requester?.full_name || r.requester?.email} · enviada {fecha(r.submitted_at ?? r.created_at)}
                  </p>
                  {r.summary && <p className="texto-celda mt-1 text-sm">“{r.summary}”</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
