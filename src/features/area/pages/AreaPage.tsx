import { Navigate } from "react-router-dom";
import { Map as MappaIcona } from "lucide-react";
import { useCompiti } from "@/features/clienti";
import { useAuth } from "@/features/auth";
import { primoNome, useStatoScheda } from "@/features/scheda";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { CardScheda } from "../components/CardScheda";

/**
 * Ingresso dell'area cliente: al primo accesso manda al benvenuto (/area/benvenuto);
 * finché la scheda onboarding non è inviata mostra solo quella. Dopo l'invio il
 * cliente entra nel suo spazio (/area/dashboard). Se ha già il piano d'azione della chiamata,
 * lo si dice: la roadmap arriva appena invia l'onboarding (03/12/2026, Wesley: «se manca l'onboarding
 * sarà il primo messaggio da fare; solo dopo potrà creare il suo piano»).
 */
export default function AreaPage() {
  const { utente } = useAuth();
  const stato = useStatoScheda(utente?.id);
  // Chi ha già fatto la chiamata con Wesley ha il piano d'azione: manca solo l'onboarding per la roadmap (03/12/2026).
  const compiti = useCompiti(utente?.id ?? "");
  const haPiano = (compiti.data ?? []).some((c) => !c.padre_id);
  if (!utente) return null;
  if (stato.isLoading) return <SkeletonBlocco altezza="h-40" />;
  if (stato.data?.stato === "inviato") return <Navigate to="/area/dashboard" replace />;
  // Primo accesso: prima il benvenuto (video, requisiti, Instagram), poi la scheda.
  if (stato.data && !stato.data.benvenutoIl) return <Navigate to="/area/benvenuto" replace />;

  const nome = primoNome(utente.nombre);

  return (
    <div className="grid gap-7">
      <PageHeader
        occhiello={`La tua area${nome ? ` · ${nome}` : ""}`}
        titolo="Il tuo onboarding"
        sottotitolo="Rispondi alle domande dell'onboarding: sono la base su cui Wesley e il suo team costruiranno il tuo percorso. Appena le invii, si apre il tuo spazio di lavoro."
      />
      {haPiano ? (
        <p className="flex items-start gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-[15px] leading-snug">
          <MappaIcona className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <span>
            <span className="font-semibold">Hai già fatto la chiamata con Wesley: manca solo questo.</span> Appena invii l'onboarding, Aura costruisce
            la tua roadmap: dove vuoi arrivare nei prossimi mesi e le fasi per arrivarci, con le tappe decise in chiamata.
          </span>
        </p>
      ) : null}
      <CardScheda clienteId={utente.id} />
    </div>
  );
}
