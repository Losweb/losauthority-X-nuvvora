import { useAuth } from "@/features/auth";
import { primoNome } from "@/features/scheda";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { LeveCliente } from "../components/LeveCliente";

/** /area/leve → «Leve» (01/12/2026, Wesley: «una sezione Leva separata sotto Tendenze»). */
export default function LeveClientePage() {
  const { utente } = useAuth();
  const nome = utente ? primoNome(utente.nombre) : null;
  return (
    <div className="mx-auto grid w-full max-w-[1080px] gap-6">
      <PageHeader
        className="mb-0"
        occhiello={nome ? `Ciao ${nome}` : undefined}
        titolo="Leve"
        sottotitolo="Le notizie di cui parlano tutti questa settimana, in Italia e nel mondo: agganciale al tuo lavoro per farti vedere da più persone."
      />
      <LeveCliente />
    </div>
  );
}
