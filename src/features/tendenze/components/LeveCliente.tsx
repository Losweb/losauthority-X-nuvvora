import { useState } from "react";
import { StatoVuoto } from "@/shared/components/layout/StatoCaricamento";
import { useSettimaneCliente, useTendenzeCliente } from "../hooks/useTendenze";
import { CardLeva } from "./CardLeva";
import { SceltaSettimana } from "./TendenzeCliente";

/**
 * Area cliente → Leve (`/area/leve`, 01/12/2026): gli argomenti di cui parlano tutti in Italia e nel
 * mondo, con come agganciarli al proprio lavoro. Escono il sabato alle 19:00, ultime 4 settimane.
 */
export function LeveCliente() {
  const settimane = useSettimaneCliente();
  const [scelta, setScelta] = useState<string | null>(null);
  const elenco = settimane.data ?? [];
  const settimana = elenco.find((w) => w.settimana === scelta) ?? elenco[0] ?? null;
  const { data } = useTendenzeCliente(settimana);
  if (!settimane.isLoading && !settimana) {
    return <StatoVuoto titolo="Le prime leve escono sabato alle 19:00" testo="Ogni settimana trovi qui le notizie di cui tutti parlano e come usarle nei tuoi video." />;
  }
  if (!settimana) return null;
  const leve = data?.leve ?? [];
  return (
    <>
      <SceltaSettimana elenco={elenco} scelta={settimana.settimana} onScegli={setScelta} />
      <div className="grid gap-3 lg:grid-cols-2">
        {leve.map((l, i) => (
          <CardLeva key={l.id} leva={l} numero={i + 1} conUsa />
        ))}
      </div>
    </>
  );
}
