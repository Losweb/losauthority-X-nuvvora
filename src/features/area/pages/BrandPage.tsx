import { useAuth } from "@/features/auth";
import { ModuloBrand, useBrand, useSimulazioneBrand } from "@/features/brand";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";

/**
 * Fondamenta → Brand (05/12/2026, Wesley: «mettilo dentro Fondamenta»): colori, font, handle, logo e tono del cliente.
 * Li usa il regista di Los-editors quando nella scheda di uno stile si sceglie «Usa il tuo kit brand».
 * Solo in sviluppo: `/dev/brand?simulazione=1`.
 */
export default function BrandPage() {
  const { utente } = useAuth();
  const sim = useSimulazioneBrand();
  const brand = useBrand(utente?.id);
  return (
    <div className="mx-auto grid w-full max-w-[860px] grid-cols-[minmax(0,1fr)] gap-5">
      <PageHeader className="mb-0" titolo="Brand" sottotitolo="I colori, i font e il profilo con cui montare i tuoi video. Negli stili di Los-editors scegli «Usa il tuo kit brand» e il video esce con questi." />
      {brand.isLoading ? <SkeletonBlocco altezza="h-96" /> : brand.isError ? <ErroreCaricamento messaggio="Non è stato possibile leggere il tuo brand." /> : (
        <ModuloBrand iniziale={brand.data ?? null} clienteId={sim ? undefined : utente?.id} />
      )}
    </div>
  );
}
