import { useState, type FormEvent, type ReactNode } from "react";
import { Repeat } from "lucide-react";
import { AIUTO, FACCIA, LUOGHI, TEMPO, type Disponibilita } from "@serie-forma/forma";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/lib/utils";

const chiave = (clienteId: string) => `losauthority:serie:disponibilita:${clienteId}`;
const VUOTA: Disponibilita = { luoghi: [], faccia: null, aiuto: null, tempo: null };

/** Le risposte dell'ultima volta (solo su questo dispositivo): la prossima volta si parte da lì. */
function leggi(clienteId: string): Disponibilita {
  try {
    const v = JSON.parse(window.localStorage.getItem(chiave(clienteId)) ?? "null") as Disponibilita | null;
    return v && Array.isArray(v.luoghi) ? { ...VUOTA, ...v } : VUOTA;
  } catch {
    return VUOTA;
  }
}
function ricorda(clienteId: string, d: Disponibilita) {
  try {
    window.localStorage.setItem(chiave(clienteId), JSON.stringify(d));
  } catch {
    // senza storage si richiede la prossima volta
  }
}

/** Una pastiglia da scegliere (sì/no). */
function Scelta({ attiva, onClick, children }: { attiva: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={attiva}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1.5 text-[13px] leading-tight transition-colors pointer-coarse:py-2",
        attiva ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-surface",
      )}
    >
      {children}
    </button>
  );
}

function Domanda({ titolo, aiuto, children }: { titolo: string; aiuto?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-[14px] font-semibold">
        {titolo} {aiuto ? <span className="font-normal text-muted-foreground">{aiuto}</span> : null}
      </legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
}

interface Props {
  clienteId: string;
  errore: boolean;
  onCrea: (m: { richiesta: string; disponibilita: Disponibilita }) => void;
  onAnnulla?: () => void;
}

/**
 * L'inizio delle Content Series (30/11/2026, Wesley: «dipende dalla disponibilità del cliente: può uscire a
 * registrare? chi non può uscire ma ha un tablet o un pc può inventarsi altro in casa»): dove può girare,
 * se mette la faccia, chi lo aiuta, quanto tempo ha. Tutto facoltativo; Aura costruisce le serie su questo.
 */
export function InizioSerie({ clienteId, errore, onCrea, onAnnulla }: Props) {
  const [d, setD] = useState<Disponibilita>(() => leggi(clienteId));
  const [testo, setTesto] = useState("");
  const luogo = (v: string) => setD((x) => ({ ...x, luoghi: x.luoghi.includes(v) ? x.luoghi.filter((l) => l !== v) : [...x.luoghi, v] }));
  const uno = (campo: "faccia" | "aiuto" | "tempo", v: string) => setD((x) => ({ ...x, [campo]: x[campo] === v ? null : v }));
  const invia = (e: FormEvent) => {
    e.preventDefault();
    ricorda(clienteId, d);
    onCrea({ richiesta: testo.trim(), disponibilita: d });
  };
  return (
    <section className="grid w-full max-w-[720px] gap-5 rounded-2xl border bg-card/70 p-5 md:p-7">
      <div className="grid gap-2">
        <h2 className="text-[22px] leading-tight font-bold">{errore ? "Aura non è riuscita a finire le serie" : "Le tue content series"}</h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {errore
            ? "Riprova: di solito al secondo giro va."
            : "Una content series è un video che si ripete: una cosa resta fissa, una cambia. Aura ne pensa da 4 a 6 per il tuo cliente ideale, partendo da quello che puoi girare davvero."}
        </p>
      </div>
      <form onSubmit={invia} className="grid gap-5 border-t pt-5">
        <Domanda titolo="Dove puoi registrare?" aiuto="(anche più di uno)">
          {LUOGHI.map((l) => (
            <Scelta key={l.valore} attiva={d.luoghi.includes(l.valore)} onClick={() => luogo(l.valore)}>
              {l.etichetta}
            </Scelta>
          ))}
        </Domanda>
        <Domanda titolo="Ti va di mettere la faccia?">
          {FACCIA.map((l) => (
            <Scelta key={l.valore} attiva={d.faccia === l.valore} onClick={() => uno("faccia", l.valore)}>
              {l.etichetta}
            </Scelta>
          ))}
        </Domanda>
        <Domanda titolo="Qualcuno ti aiuta a girare?">
          {AIUTO.map((l) => (
            <Scelta key={l.valore} attiva={d.aiuto === l.valore} onClick={() => uno("aiuto", l.valore)}>
              {l.etichetta}
            </Scelta>
          ))}
        </Domanda>
        <Domanda titolo="Quanto tempo hai per girare?">
          {TEMPO.map((l) => (
            <Scelta key={l.valore} attiva={d.tempo === l.valore} onClick={() => uno("tempo", l.valore)}>
              {l.etichetta}
            </Scelta>
          ))}
        </Domanda>
        <label className="grid gap-2 text-[14px] font-semibold">
          <span>
            Qualcosa da sapere? <span className="font-normal text-muted-foreground">(facoltativo)</span>
          </span>
          <Textarea rows={2} maxLength={800} value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Es. ho un laboratorio dove creo i prodotti, ho un'idea di serie da valutare, voglio vendere di più" className="font-normal" />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">
            <Repeat aria-hidden /> {errore ? "Riprova" : "Crea le serie"}
          </Button>
          {onAnnulla ? (
            <Button type="button" variant="ghost" onClick={onAnnulla}>
              Torna alle serie
            </Button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
