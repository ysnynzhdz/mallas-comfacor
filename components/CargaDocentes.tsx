"use client";
import { useActionState } from "react";
import { crearCuentasPendientes, type CargaState, type CuentaCreada } from "@/app/actions/docentes";

export type Pendiente = { id: string; full_name: string; email: string; areas: string; grades: string; creada: boolean };

function csv(cuentas: CuentaCreada[]) {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const filas = [["Nombre", "Correo", "Contraseña temporal", "Áreas", "Nota"], ...cuentas.map((c) => [c.nombre, c.correo, c.clave ?? "", c.areas, c.nota])];
  return "﻿" + filas.map((f) => f.map(esc).join(";")).join("\r\n");
}

/** Carga masiva de docentes desde la Asignación Académica: revisar, marcar y crear cuentas. */
export function CargaDocentes({ pendientes }: { pendientes: Pendiente[] }) {
  const [state, action, pending] = useActionState<CargaState, FormData>(crearCuentasPendientes, {});
  const porCrear = pendientes.filter((p) => !p.creada);
  const creados = pendientes.length - porCrear.length;

  if (state.cuentas) {
    const href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv(state.cuentas));
    return (
      <div>
        <p role="status" className="mb-3 rounded-lg bg-green-50 p-3 text-sm font-semibold text-green-800">{state.ok}</p>
        <div className="mb-3 flex flex-wrap gap-2 print:hidden">
          <a href={href} download="cuentas-docentes-mallas-comfacor.csv" className="btn-primario">Descargar lista (Excel)</a>
          <button type="button" onClick={() => window.print()} className="btn-secundario">Imprimir</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-institucional-claro text-left">
              <tr><th className="p-2">Nombre</th><th className="p-2">Correo</th><th className="p-2">Contraseña temporal</th><th className="p-2">Áreas</th><th className="p-2">Nota</th></tr>
            </thead>
            <tbody>
              {state.cuentas.map((c) => (
                <tr key={c.correo} className="border-t border-linea">
                  <td className="p-2 font-semibold">{c.nombre}</td>
                  <td className="p-2">{c.correo}</td>
                  <td className="p-2 font-mono text-base">{c.clave ?? "—"}</td>
                  <td className="p-2">{c.areas}</td>
                  <td className="p-2 text-slate-600">{c.nota}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Cada docente entra a la plataforma con su correo y esta contraseña; el sistema le pedirá cambiarla la primera vez.
        </p>
      </div>
    );
  }

  return (
    <form action={action}>
      <p className="mb-3 text-sm text-slate-700">
        {porCrear.length} docente(s) por crear{creados > 0 ? ` · ${creados} ya tienen cuenta` : ""}. Revise las áreas y desmarque a quien no
        deba tener cuenta todavía. Luego toque <strong>Crear cuentas</strong>.
      </p>
      {porCrear.length > 0 && (
        <fieldset disabled={pending} className="contents">
          <div className="mb-3 max-h-[28rem] overflow-y-auto rounded-md border border-linea">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-institucional-claro text-left">
                <tr><th className="w-10 p-2"></th><th className="p-2">Docente</th><th className="p-2">Áreas que podrá editar</th><th className="p-2">Grados</th></tr>
              </thead>
              <tbody>
                {porCrear.map((p) => (
                  <tr key={p.id} className="border-t border-linea align-top">
                    <td className="p-2"><input type="checkbox" name="ids" value={p.id} defaultChecked className="size-4" aria-label={`Crear cuenta de ${p.full_name}`} /></td>
                    <td className="p-2"><span className="font-semibold">{p.full_name}</span><br /><span className="text-slate-600">{p.email}</span></td>
                    <td className="p-2">{p.areas || <span className="text-orange-800">Sin área (solo consulta)</span>}</td>
                    <td className="p-2">{p.grades}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn-primario">Crear cuentas</button>
        </fieldset>
      )}
      {pending && <p className="mt-2 text-sm text-slate-600">Creando cuentas… puede tardar un minuto.</p>}
      {state.error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800">{state.error}</p>}
    </form>
  );
}
