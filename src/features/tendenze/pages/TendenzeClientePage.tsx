import { useAuth } from "@/features/auth";
import { primoNome } from "@/features/scheda";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { StatoVuoto } from "@/shared/components/layout/StatoCaricamento";
import { TendenzeCliente } from "../components/TendenzeCliente";
import { useSettimaneCliente } from "../hooks/useTendenze";

/**
 * /area/tendenze → «Tendenze» (01/12/2026, Wesley: «una sezione sotto Dashboard chiamata Tendenze, così
 * separiamo e si vede meglio»): video virali dall'Italia e dall'estero e argomenti leva, ultime 4 settimane.
 */
export default function TendenzeClientePage() {
  const { utente } = useAuth();
  const settimane = useSettimaneCliente();
  const nome = utente ? primoNome(utente.nombre) : null;
  return (
    <div className="mx-auto grid w-full max-w-[1080px] gap-7">
      <PageHeader
        className="mb-0"
        occhiello={nome ? `Ciao ${nome}` : undefined}
        titolo="Tendenze"
        sottotitolo="Ogni sabato alle 19:00 i video più virali della settimana e gli argomenti di cui si parla, con l'idea pronta da rifare per il tuo lavoro."
      />
      {!settimane.isLoading && (settimane.data ?? []).length === 0 ? (
        <StatoVuoto titolo="Le prime tendenze escono sabato alle 19:00" testo="Ogni settimana trovi qui i video più virali e gli argomenti di cui tutti parlano." />
      ) : (
        <TendenzeCliente />
      )}
    </div>
  );
}
