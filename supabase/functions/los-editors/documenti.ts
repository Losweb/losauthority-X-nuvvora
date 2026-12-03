/**
 * I documenti del metodo (`los_documenti`, solo aggiunta, a versioni). `segreto` lo legge solo il regista dentro
 * questa funzione; `mestiere` torna alla CLI. Nessun token li legge dall'API (RLS senza policy).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { HttpError } from "../_shared/http.ts";

export type TipoDocumento = "segreto" | "mestiere";
export interface Documento {
  slug: string;
  versione: number;
  tipo: TipoDocumento;
  titolo: string;
  testo: string;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/;

/** L'ultima versione di un documento, o null. */
export async function ultimo(admin: SupabaseClient, slug: string): Promise<Documento | null> {
  const { data, error } = await admin
    .from("los_documenti")
    .select("slug, versione, tipo, titolo, testo")
    .eq("slug", slug)
    .order("versione", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`los_documenti ${slug}: ${error.message}`);
  return (data as Documento | null) ?? null;
}

/** Elenco dell'ultima versione di ogni documento, SENZA testo. */
export async function elenco(admin: SupabaseClient): Promise<{ slug: string; versione: number; tipo: TipoDocumento; titolo: string; caratteri: number }[]> {
  const { data, error } = await admin.from("los_documenti").select("slug, versione, tipo, titolo, testo").order("slug").order("versione", { ascending: false });
  if (error) throw new Error(`los_documenti elenco: ${error.message}`);
  const visti = new Set<string>();
  const out: { slug: string; versione: number; tipo: TipoDocumento; titolo: string; caratteri: number }[] = [];
  for (const d of (data ?? []) as Documento[]) {
    if (visti.has(d.slug)) continue;
    visti.add(d.slug);
    out.push({ slug: d.slug, versione: d.versione, tipo: d.tipo, titolo: d.titolo, caratteri: d.testo.length });
  }
  return out;
}

/** Pubblica una nuova versione (se il testo è uguale all'ultima non ne crea un'altra). */
export async function pubblica(
  admin: SupabaseClient,
  utente: string,
  b: { slug?: unknown; tipo?: unknown; titolo?: unknown; testo?: unknown },
): Promise<{ slug: string; versione: number; nuova: boolean }> {
  const slug = typeof b.slug === "string" ? b.slug.trim() : "";
  const tipo = b.tipo === "segreto" || b.tipo === "mestiere" ? b.tipo : null;
  const titolo = typeof b.titolo === "string" ? b.titolo.trim() : "";
  const testo = typeof b.testo === "string" ? b.testo : "";
  if (!SLUG.test(slug) || slug.length > 80) throw new HttpError(400, "slug non valido (es. stile/carosello)");
  if (!tipo) throw new HttpError(400, "tipo: segreto o mestiere");
  if (!titolo || titolo.length > 160) throw new HttpError(400, "titolo mancante o troppo lungo");
  if (!testo.trim() || testo.length > 400_000) throw new HttpError(400, "testo mancante o oltre 400.000 caratteri");

  const prima = await ultimo(admin, slug);
  if (prima && prima.testo === testo && prima.tipo === tipo && prima.titolo === titolo) return { slug, versione: prima.versione, nuova: false };
  const versione = (prima?.versione ?? 0) + 1;
  const { error } = await admin.from("los_documenti").insert({ slug, versione, tipo, titolo, testo, creato_da: utente });
  if (error) throw new Error(`los_documenti insert: ${error.message}`);
  return { slug, versione, nuova: true };
}
