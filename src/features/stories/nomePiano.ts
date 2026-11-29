import type { RigaPiano } from "./hooks/usePianoStories";

const giornoMese = (iso: string) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long" });
const ora = (iso: string) => new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });

/** «29 novembre» con l'articolo giusto: «del 29 novembre», «dell'8 novembre», «del 1° novembre». */
function conArticolo(iso: string, del: "del" | "il") {
  const g = new Date(iso).getDate();
  const testo = giornoMese(iso);
  if (g === 1) return `${del} 1°${testo.slice(1)}`;
  if (g === 8 || g === 11) return `${del === "del" ? "dell'" : "l'"}${testo}`;
  return `${del} ${testo}`;
}

const stessoGiorno = (a: RigaPiano, b: RigaPiano) => giornoMese(a.created_at) === giornoMese(b.created_at);

/** «Creata il 29 novembre», con l'ora se nello stesso giorno ci sono più piani. */
export function quandoPiano(p: RigaPiano, tutti: RigaPiano[]) {
  const doppio = tutti.some((a) => a.id !== p.id && stessoGiorno(a, p));
  return `Creata ${conArticolo(p.created_at, "il")}${doppio ? ` alle ${ora(p.created_at)}` : ""}`;
}

/** Il nome del piano: quello scelto dal cliente, se no «Settimana del 29 novembre» (con l'ora se serve). */
export function nomePiano(p: RigaPiano, tutti: RigaPiano[]) {
  if (p.nome?.trim()) return p.nome.trim();
  const doppio = tutti.some((a) => a.id !== p.id && !a.nome?.trim() && stessoGiorno(a, p));
  return `Settimana ${conArticolo(p.created_at, "del")}${doppio ? `, ${ora(p.created_at)}` : ""}`;
}
