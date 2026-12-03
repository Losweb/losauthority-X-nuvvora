import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ErroreAudio, estraiAudio } from "@/features/skool-video/audio/estraiAudio";
import { ErroreEdge, invocaEdge, messaggioErrore } from "@/shared/utils/invocaEdge";
import { logDev } from "@/shared/utils/errors";
import { normalizzaCurva, type PuntoCurva } from "@laboratorio-forma/curva";
import { estraiFogli, nomeFoglio } from "../lib/fotogrammi";
import { BUCKET_LABORATORIO, MAX_DURATA_LABORATORIO, type EsitoVideo, type PiattaformaVideo } from "../types";
import { chiaviLaboratorio } from "./useLaboratorio";

export interface DatiNuovoVideo {
  file: File;
  titolo: string;
  piattaforma: PiattaformaVideo;
  esito: EsitoVideo;
  visualizzazioni: number | null;
  curva: PuntoCurva[];
  /** Durata letta dal file nel primo passo (null se il browser non la sa). */
  durata: number | null;
}

/** La frase che il popup mostra mentre il browser prepara il video. */
export type FaseAnalisi = { testo: string; percento: number | null };

const MSG_LUNGO = `Il Laboratorio è per i video brevi: massimo ${MAX_DURATA_LABORATORIO / 60} minuti.`;

async function carica(percorso: string, file: Blob, tipo: string) {
  const { error } = await supabase.storage.from(BUCKET_LABORATORIO).upload(percorso, file, { contentType: tipo, upsert: false });
  if (error) throw error;
}

/**
 * «Analizza»: il browser estrae audio e fogli di fotogrammi (il video non lascia il computer), li carica
 * nella cartella del cliente, scrive la riga (`bozza`) e chiama aura-laboratorio, che la porta «in corso».
 * Se qualcosa si rompe prima della chiamata, si cancella quello che era già stato caricato.
 */
export function useAnalizzaVideo(clienteId: string) {
  const queryClient = useQueryClient();
  const [fase, setFase] = useState<FaseAnalisi | null>(null);
  const mutation = useMutation({
    mutationFn: async (d: DatiNuovoVideo) => {
      const id = crypto.randomUUID();
      const cartella = `${clienteId}/${id}`;
      const caricati: string[] = [];
      let rigaScritta = false;
      try {
        setFase({ testo: "Preparo l'audio…", percento: null });
        const audio = await estraiAudio(
          d.file,
          (a) => setFase(a.fase === "motore" ? { testo: "Preparo gli strumenti (solo la prima volta)…", percento: null } : { testo: "Preparo l'audio…", percento: a.percento }),
          { kbps: 24, maxDurataSec: MAX_DURATA_LABORATORIO, messaggioTroppoLungo: MSG_LUNGO },
        );
        const durata = audio.durataSec > 0 ? audio.durataSec : (d.durata ?? 0);
        if (durata <= 0) throw new ErroreAudio("Non riesco a leggere la durata del video.");

        setFase({ testo: "Preparo i fotogrammi…", percento: 0 });
        const fogli = await estraiFogli(d.file, durata, (fatti, totale) => setFase({ testo: "Preparo i fotogrammi…", percento: Math.round((fatti / totale) * 100) }));

        setFase({ testo: "Mando il materiale ad Aura…", percento: 0 });
        const totale = audio.blocchi.length + fogli.length;
        let fatti = 0;
        for (const b of audio.blocchi) {
          const p = `${cartella}/audio-${b.indice}.mp3`;
          await carica(p, b.file, "audio/mpeg");
          caricati.push(p);
          setFase({ testo: "Mando il materiale ad Aura…", percento: Math.round((++fatti / totale) * 100) });
        }
        for (const [k, f] of fogli.entries()) {
          const p = `${cartella}/${nomeFoglio(k)}`;
          await carica(p, f, "image/jpeg");
          caricati.push(p);
          setFase({ testo: "Mando il materiale ad Aura…", percento: Math.round((++fatti / totale) * 100) });
        }

        const { error } = await supabase.from("laboratorio_video").insert({
          id,
          cliente_id: clienteId,
          titolo: d.titolo.trim(),
          esito: d.esito,
          piattaforma: d.piattaforma,
          durata_s: Math.round(durata * 100) / 100,
          visualizzazioni: d.visualizzazioni,
          curva: normalizzaCurva(d.curva).map((q) => ({ t: q.t, p: Math.round(q.p) })),
          fogli: caricati.filter((p) => p.endsWith(".jpg")),
        });
        if (error) throw error;
        rigaScritta = true;

        setFase({ testo: "Aura sta guardando il video…", percento: null });
        await invocaEdge<{ video_id: string }>("aura-laboratorio", { video_id: id });
        return id;
      } catch (e) {
        // La riga resta (in bozza: si può riprovare); i file senza riga si tolgono.
        if (!rigaScritta && caricati.length > 0) await supabase.storage.from(BUCKET_LABORATORIO).remove(caricati);
        throw e;
      }
    },
    onSettled: () => {
      setFase(null);
      void queryClient.invalidateQueries({ queryKey: chiaviLaboratorio.video(clienteId) });
    },
    onError: (e) => logDev(e),
  });
  return { ...mutation, fase };
}

/** Il messaggio per il cliente quando la preparazione non riesce. */
export function messaggioAnalisi(e: unknown): string {
  if (e instanceof ErroreAudio) return e.message;
  if (e instanceof ErroreEdge) return e.message;
  if (e instanceof Error && /video non leggibile/.test(e.message)) return "Non riesco a leggere questo video: prova con il file mp4 o mov originale.";
  return messaggioErrore(e);
}
