import { useAuth } from "@/features/auth";
import { primoNome } from "@/features/scheda";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { NovitaSkool } from "../components/NovitaSkool";
import { PuntiSkool } from "../components/PuntiSkool";

/**
 * /area/dashboard → «Dashboard». Dal 02/12/2026 il percorso ha la sua pagina, `/area/percorso` (Wesley: «io
 * separerei il percorso dal dashboard»): qui restano i premi della community (punti Skool e traguardi dei
 * livelli 5-6-7) e le novità su Skool.
 */
export default function DashboardClientePage() {
  const { utente } = useAuth();
  if (!utente) return null;
  const nome = primoNome(utente.nombre);

  return (
    <div className="mx-auto grid w-full max-w-[760px] gap-7">
      <PageHeader className="mb-0" occhiello={nome ? `Ciao ${nome}` : undefined} titolo="Dashboard" />
      <PuntiSkool clienteId={utente.id} />
      <NovitaSkool />
    </div>
  );
}
