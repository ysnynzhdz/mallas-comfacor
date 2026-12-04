import { ActionForm } from "@/components/ActionForm";
import { aplicarActualizacion } from "@/app/actions/actualizaciones";
import { ACTUALIZACIONES } from "@/lib/actualizaciones";

/** Tarjetas para cargar versiones nuevas de documentos de mallas ya publicadas. */
export async function Actualizaciones({ cargadas }: { cargadas: Set<string> }) {
  const items = await Promise.all(
    ACTUALIZACIONES.map(async (a) => {
      const d = (await import(`@/data/actualizaciones/${a.id}.json`)).default as { sha256: string; cambios: unknown[] };
      return { ...a, unidades: d.cambios.length, hecha: cargadas.has(d.sha256) };
    }),
  );
  const pendientes = items.filter((i) => !i.hecha);
  if (pendientes.length === 0) return null;
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-lg font-bold">Documentos actualizados por cargar</h2>
      <ul className="space-y-3">
        {pendientes.map((a) => (
          <li key={a.id} className="tarjeta border-l-4 border-l-naranja">
            <p className="font-bold">{a.areaName} · «{a.file}» ({a.fecha})</p>
            <p className="mb-3 text-sm text-slate-700">
              Cambiaron <strong>{a.unidades} unidades</strong>. Al tocar el botón se crea una solicitud por cada una, para que usted la
              revise lado a lado y la apruebe o la rechace. Nada se publica hasta que usted lo apruebe. La información general del área
              (identificación, integrantes, fines) se actualiza de una vez y la versión anterior queda guardada.
            </p>
            <ActionForm action={aplicarActualizacion}>
              <input type="hidden" name="id" value={a.id} />
              <button className="btn-primario">Crear solicitudes para revisar</button>
            </ActionForm>
          </li>
        ))}
      </ul>
    </section>
  );
}
