"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { ACTUALIZACIONES } from "@/lib/actualizaciones";
import type { ActionState } from "@/app/actions/admin";

/** Crea una solicitud pendiente por cada unidad que cambió en la nueva versión del documento. */
export async function aplicarActualizacion(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const k = ACTUALIZACIONES.find((x) => x.id === String(formData.get("id")));
  if (!k) return { error: "Actualización no reconocida." };
  const d = (await import(`@/data/actualizaciones/${k.id}.json`)).default;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("update_plan_from_document", { p_area_slug: k.area, p_year: k.year, d });
  if (error) return { error: error.message.replace(/^.*?ERROR:\s*/, "") };
  revalidatePath("/", "layout");
  redirect(`/admin/solicitudes?actualizacion=${data}`);
}

/** Aprueba de una vez todas las solicitudes pendientes creadas desde un mismo documento. */
export async function aprobarTodasDocumento(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  if (formData.get("confirmo") !== "1") return { error: "Marque la casilla para confirmar que revisó los cambios." };
  const summary = String(formData.get("summary") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("approve_requests_from_document", { p_summary: summary, p_notes: null });
  if (error) return { error: error.message.replace(/^.*?ERROR:\s*/, "") };
  revalidatePath("/", "layout");
  const r = data as { aprobadas: number; pendientes: number };
  redirect(`/admin/solicitudes?bloque=${r.aprobadas}&quedan=${r.pendientes}`);
}
