import { useEffect, useId, useState, type FormEvent } from "react";
import { ImagePlus, Loader2, Save, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { BRAND_VUOTO, FONT_BRAND, type Brand, useCaricaLogo, useLogoUrl, useSalvaBrand } from "../hooks/useBrand";

const HEX = /^#[0-9A-F]{6}$/;
const COLORI: { chiave: "colore_sfondo" | "colore_testo" | "colore_accento" | "colore_secondario"; nome: string; aiuto: string }[] = [
  { chiave: "colore_sfondo", nome: "Sfondo", aiuto: "il fondo delle schede e della grafica" },
  { chiave: "colore_testo", nome: "Testo", aiuto: "le scritte sullo sfondo" },
  { chiave: "colore_accento", nome: "Accento", aiuto: "parole chiave, pillole, dettagli" },
  { chiave: "colore_secondario", nome: "Secondario", aiuto: "facoltativo" },
];
/** Font che non sono su Google Fonts: nell'anteprima si vede un font simile. */
const SENZA_GOOGLE = new Set(["Proxima", "Hiragino", "TikTok Sans"]);

/** Carica dal web il font scelto, solo per l'anteprima della pagina. */
function useFontAnteprima(nome: string | null) {
  useEffect(() => {
    if (!nome || SENZA_GOOGLE.has(nome)) return;
    const id = `font-brand-${nome.replace(/\s/g, "-")}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id; link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(nome)}:ital,wght@0,400;0,700;0,800;1,400;1,500&display=swap`;
    document.head.appendChild(link);
  }, [nome]);
}

/**
 * Il modulo del brand (Fondamenta → Brand): a sinistra i campi, a destra l'anteprima di una scheda di reel nei colori e
 * nei font scelti, così si vede subito come verranno i video con «Usa il tuo kit brand».
 */
export function ModuloBrand({ iniziale, clienteId }: { iniziale: Brand | null; clienteId: string | undefined }) {
  const id = useId();
  const [b, setB] = useState<Brand>(iniziale ?? BRAND_VUOTO);
  useEffect(() => { setB(iniziale ?? BRAND_VUOTO); }, [iniziale]);
  const salva = useSalvaBrand(clienteId);
  const logo = useCaricaLogo(clienteId);
  const logoUrl = useLogoUrl(b.logo_path);
  useFontAnteprima(b.font_titoli); useFontAnteprima(b.font_testo);
  const imposta = <K extends keyof Brand>(k: K, v: Brand[K]) => setB((x) => ({ ...x, [k]: v }));

  const handleOk = !b.handle || /^@?[A-Za-z0-9._]{1,40}$/.test(b.handle);
  const coloriOk = COLORI.every((c) => !b[c.chiave] || HEX.test(b[c.chiave] ?? ""));
  const invia = (e: FormEvent) => {
    e.preventDefault();
    if (!handleOk || !coloriOk) return;
    const pulito: Brand = { ...b, nome_brand: b.nome_brand?.trim() || null, handle: b.handle?.trim() ? (b.handle.trim().startsWith("@") ? b.handle.trim() : `@${b.handle.trim()}`) : null, tono: b.tono?.trim() || null };
    salva.mutate(pulito);
  };

  return (
    <form onSubmit={invia} className="grid gap-6 md:grid-cols-[minmax(0,1fr)_260px] md:items-start">
      <div className="grid gap-5 rounded-lg border border-line bg-card p-5 shadow-xs md:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-nome`}>Nome del brand</Label>
            <Input id={`${id}-nome`} value={b.nome_brand ?? ""} maxLength={80} onChange={(e) => imposta("nome_brand", e.target.value)} placeholder="es. Studio Rossi" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-handle`}>Handle del profilo</Label>
            <Input id={`${id}-handle`} value={b.handle ?? ""} maxLength={41} onChange={(e) => imposta("handle", e.target.value)} placeholder="@iltuoprofilo" aria-invalid={!handleOk} />
            {!handleOk ? <p className="text-[13px] text-destructive">Solo lettere, numeri, punto e trattino basso.</p> : null}
          </div>
        </div>

        <fieldset className="grid gap-3">
          <legend className="mb-1 text-sm font-medium">Colori</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {COLORI.map((c) => {
              const v = b[c.chiave] ?? "";
              return (
                <div key={c.chiave} className="flex items-center gap-3">
                  <input type="color" aria-label={`Scegli il colore ${c.nome}`} value={HEX.test(v) ? v : "#ffffff"} onChange={(e) => imposta(c.chiave, e.target.value.toUpperCase())}
                    className="size-11 shrink-0 cursor-pointer rounded-md border border-line bg-transparent p-0.5" />
                  <div className="grid min-w-0 flex-1 gap-0.5">
                    <Label htmlFor={`${id}-${c.chiave}`} className="text-[13px]">{c.nome} <span className="font-normal text-muted-foreground">· {c.aiuto}</span></Label>
                    <Input id={`${id}-${c.chiave}`} value={v} placeholder="#RRGGBB" maxLength={7} className="h-8 font-mono text-[13px] uppercase"
                      onChange={(e) => imposta(c.chiave, e.target.value.toUpperCase() || null)} aria-invalid={!!v && !HEX.test(v)} />
                  </div>
                </div>
              );
            })}
          </div>
          {!coloriOk ? <p className="text-[13px] text-destructive">I colori si scrivono come #D9CFBD (# e sei caratteri).</p> : null}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          {(["font_titoli", "font_testo"] as const).map((k) => (
            <div key={k} className="grid gap-1.5">
              <Label htmlFor={`${id}-${k}`}>{k === "font_titoli" ? "Font dei titoli" : "Font del testo (riga piccola)"}</Label>
              <select id={`${id}-${k}`} value={b[k] ?? ""} onChange={(e) => imposta(k, e.target.value || null)}
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="">Quello dello stile</option>
                {FONT_BRAND.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
          ))}
        </div>

        <div className="grid gap-1.5">
          <Label>Logo</Label>
          <div className="flex flex-wrap items-center gap-3">
            {logoUrl.data ? <img src={logoUrl.data} alt="Il tuo logo" className="h-12 max-w-[160px] rounded border border-line bg-white object-contain p-1" /> : null}
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm hover:bg-muted">
              {logo.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
              {b.logo_path ? "Cambia logo" : "Carica il logo"}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" disabled={logo.isPending}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) logo.mutate(f, { onSuccess: (p) => imposta("logo_path", p) }); e.target.value = ""; }} />
            </label>
            {b.logo_path ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => imposta("logo_path", null)}><Trash2 aria-hidden /> Togli</Button>
            ) : null}
          </div>
          <p className="text-[13px] text-muted-foreground">PNG con lo sfondo trasparente, fino a 5 MB.</p>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-tono`}>Tono (facoltativo)</Label>
          <Textarea id={`${id}-tono`} value={b.tono ?? ""} maxLength={600} rows={2} onChange={(e) => imposta("tono", e.target.value)} placeholder="es. diretto e caldo, niente parole da venditore" />
        </div>

        <div>
          <Button type="submit" disabled={salva.isPending || !handleOk || !coloriOk}>
            {salva.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />} Salva il brand
          </Button>
        </div>
      </div>

      <Anteprima b={b} logo={logoUrl.data ?? null} />
    </form>
  );
}

/** Una scheda di reel nei colori del brand: scheda in alto, chi parla sotto (come lo stile «Foto + Animazioni Motion»). */
function Anteprima({ b, logo }: { b: Brand; logo: string | null }) {
  const fondo = b.colore_sfondo && HEX.test(b.colore_sfondo) ? b.colore_sfondo : "#D9CFBD";
  const testo = b.colore_testo && HEX.test(b.colore_testo) ? b.colore_testo : "#111111";
  const accento = b.colore_accento && HEX.test(b.colore_accento) ? b.colore_accento : "#8C7A5B";
  const titoli = b.font_titoli && !SENZA_GOOGLE.has(b.font_titoli) ? `'${b.font_titoli}', sans-serif` : "Montserrat, sans-serif";
  const corsivo = b.font_testo && !SENZA_GOOGLE.has(b.font_testo) ? `'${b.font_testo}', serif` : "'Playfair Display', serif";
  return (
    <div className="grid justify-items-center gap-2 md:sticky md:top-4">
      <div className="relative aspect-[9/16] w-[220px] overflow-hidden rounded-[22px] border-4 border-foreground/80 bg-[#c9a27a] shadow-md" aria-label="Anteprima del brand in un reel">
        <div className="absolute inset-x-0 top-0 grid h-[46%] content-center justify-items-center gap-1 px-3 text-center" style={{ background: fondo }}>
          {logo ? <img src={logo} alt="" className="absolute top-2 left-2 h-5 max-w-[60px] object-contain" /> : null}
          <span style={{ fontFamily: corsivo, fontStyle: "italic", color: testo, opacity: 0.8 }} className="text-[13px] leading-none">rimuove le</span>
          <span style={{ fontFamily: titoli, color: testo }} className="text-[26px] leading-none font-extrabold tracking-tight uppercase">Finiture</span>
          <span className="mt-1.5 h-12 w-24 rounded-md" style={{ background: `color-mix(in srgb, ${testo} 22%, ${fondo})` }} />
        </div>
        <div className="absolute inset-x-0 top-[46%] h-2" style={{ background: `color-mix(in srgb, ${fondo} 45%, #ffffff)` }} />
        <div className="absolute inset-x-0 bottom-0 top-[47%] bg-gradient-to-b from-[#d8b48c] to-[#7a5a3e]" />
        <div className="absolute bottom-[8%] left-1/2 size-16 -translate-x-1/2 rounded-full bg-[#f1ebe2]/90" aria-hidden />
        {b.handle ? (
          <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap" style={{ background: accento, color: "#fff", fontFamily: titoli }}>
            {b.handle.startsWith("@") ? b.handle : `@${b.handle}`}
          </span>
        ) : null}
      </div>
      <p className="max-w-[220px] text-center text-[12px] text-muted-foreground">Così il regista usa il tuo brand quando scegli «Usa il tuo kit brand» in uno stile.</p>
    </div>
  );
}
