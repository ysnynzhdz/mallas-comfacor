"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { adminClientOrNull } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";

export type CuentaCreada = { nombre: string; correo: string; clave: string | null; areas: string; nota: string };
export type CargaState = { error?: string; ok?: string; cuentas?: CuentaCreada[] };

function tempPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/**
 * Crea las cuentas de los docentes marcados en la lista "docentes por crear"
 * (cargada desde la Asignación Académica), los activa y les asigna sus áreas.
 * Las contraseñas temporales se muestran una sola vez; no se guardan en ninguna parte.
 */
export async function crearCuentasPendientes(_: CargaState, formData: FormData): Promise<CargaState> {
  await requireAdmin();
  const admin = adminClientOrNull();
  if (!admin) return { error: "Falta configurar la clave secreta de Supabase en Vercel." };
  const ids = formData.getAll("ids").map(String);
  if (ids.length === 0) return { error: "Marque al menos un docente." };

  const supabase = await createClient();
  const { data: pendientes, error } = await supabase
    .from("docentes_por_crear")
    .select("id, full_name, email, area_slugs, grades")
    .in("id", ids)
    .is("profile_id", null);
  if (error) return { error: error.message };

  const { data: areas } = await supabase.from("areas").select("id, slug, name");
  const areaBySlug = new Map((areas ?? []).map((a) => [a.slug as string, a]));

  const cuentas: CuentaCreada[] = [];
  for (const d of pendientes ?? []) {
    const email = String(d.email).trim().toLowerCase();
    const slugs = (d.area_slugs as string[]) ?? [];
    const nombresAreas = slugs.map((s) => areaBySlug.get(s)?.name ?? s).join(", ") || "Solo consulta";
    let profileId: string | null = null;
    let clave: string | null = null;
    let nota = "Cuenta creada";

    const { data: existente } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
    if (existente) {
      profileId = existente.id;
      nota = "Ya tenía cuenta: se activó y se asignaron sus áreas (conserva su contraseña)";
    } else {
      clave = tempPassword();
      const { data, error: e1 } = await admin.auth.admin.createUser({
        email,
        password: clave,
        email_confirm: true,
        user_metadata: { full_name: d.full_name, must_change_password: true },
      });
      if (e1 || !data.user) {
        cuentas.push({ nombre: d.full_name, correo: email, clave: null, areas: nombresAreas, nota: `No se pudo crear: ${e1?.message ?? "error"}` });
        continue;
      }
      profileId = data.user.id;
    }

    await supabase.from("profiles").update({ active: true, full_name: d.full_name }).eq("id", profileId);
    for (const slug of slugs) {
      const area = areaBySlug.get(slug);
      if (!area) continue;
      // academic_year_id = null (todas las vigencias): se actualiza si ya existe, si no se crea
      const { data: ya } = await supabase
        .from("teacher_area_assignments")
        .select("id")
        .eq("teacher_id", profileId)
        .eq("area_id", area.id)
        .is("academic_year_id", null)
        .maybeSingle();
      if (ya) {
        await supabase.from("teacher_area_assignments").update({ active: true, grades_attended: d.grades }).eq("id", ya.id);
      } else {
        await supabase
          .from("teacher_area_assignments")
          .insert({ teacher_id: profileId, area_id: area.id, academic_year_id: null, grades_attended: d.grades, active: true });
      }
    }
    await supabase.from("docentes_por_crear").update({ profile_id: profileId, creada_en: new Date().toISOString() }).eq("id", d.id);
    cuentas.push({ nombre: d.full_name, correo: email, clave, areas: nombresAreas, nota });
  }

  revalidatePath("/admin/docentes");
  const creadas = cuentas.filter((c) => c.clave).length;
  return {
    ok: `Listo: ${creadas} cuenta(s) nueva(s). Descargue o imprima la lista de contraseñas ahora: no se volverá a mostrar.`,
    cuentas,
  };
}
