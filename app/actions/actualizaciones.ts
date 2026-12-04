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
