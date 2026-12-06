import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { ProtectedRoute, RUOLI_FINANCE, RUOLI_TEAM, homePerRuolo, useAuth } from "@/features/auth";
import { GatePercorso } from "@/features/area";
import { AppShell } from "@/shared/components/layout/AppShell";
import { ClientShell } from "@/shared/components/layout/ClientShell";
import { CaricamentoPagina } from "@/shared/components/layout/ContenutoPagina";
import { SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";

// Pagine caricate in lazy: una per modulo (rules.txt · Performance).
const LoginPage = lazy(() => import("@/features/auth/pages/LoginPage"));
const DashboardPage = lazy(() => import("@/features/dashboard/pages/DashboardPage"));
const PipelinePage = lazy(() => import("@/features/pipeline/pages/PipelinePage"));
const ClientiPage = lazy(() => import("@/features/clienti/pages/ClientiPage"));
const NuovoClientePage = lazy(() => import("@/features/clienti/pages/NuovoClientePage"));
const SchedaClientePage = lazy(() => import("@/features/clienti/pages/SchedaClientePage"));
const FinancePage = lazy(() => import("@/features/finance/pages/FinancePage"));
const LezioniPage = lazy(() => import("@/features/lezioni/pages/LezioniPage"));
const StaffPage = lazy(() => import("@/features/staff/pages/StaffPage"));
const NuovoStaffPage = lazy(() => import("@/features/staff/pages/NuovoStaffPage"));
const TagPage = lazy(() => import("@/features/tag/pages/TagPage"));
const ErroriPage = lazy(() => import("@/features/errori/pages/ErroriPage"));
const TendenzePage = lazy(() => import("@/features/tendenze/pages/TendenzePage"));
const AreaPage = lazy(() => import("@/features/area/pages/AreaPage"));
const SchedaPage = lazy(() => import("@/features/area/pages/SchedaPage"));
const BenvenutoPage = lazy(() => import("@/features/area/pages/BenvenutoPage"));
const DashboardClientePage = lazy(() => import("@/features/area/pages/DashboardClientePage"));
const PercorsoClientePage = lazy(() => import("@/features/area/pages/PercorsoClientePage"));
const TendenzeClientePage = lazy(() => import("@/features/tendenze/pages/TendenzeClientePage"));
const LeveClientePage = lazy(() => import("@/features/tendenze/pages/LeveClientePage"));
const WorkflowPage = lazy(() => import("@/features/area/pages/WorkflowPage"));
const StiliPage = lazy(() => import("@/features/area/pages/StiliPage"));
const LaboratorioVideoPage = lazy(() => import("@/features/area/pages/LaboratorioVideoPage"));
const LosEditorsPage = lazy(() => import("@/features/area/pages/LosEditorsPage"));
const CreaIdeePage = lazy(() => import("@/features/area/pages/CreaIdeePage"));
const WesleyCoachPage = lazy(() => import("@/features/area/pages/WesleyCoachPage"));
const CervelloPage = lazy(() => import("@/features/area/pages/CervelloPage"));
const AvatarPage = lazy(() => import("@/features/area/pages/AvatarPage"));
const ContrattiPage = lazy(() => import("@/features/contratti/pages/ContrattiPage"));
const NuovoInvitoPage = lazy(() => import("@/features/contratti/pages/NuovoInvitoPage"));
const ContrattoDettaglioPage = lazy(() => import("@/features/contratti/pages/ContrattoDettaglioPage"));
const OffertePage = lazy(() => import("@/features/contratti/pages/OffertePage"));
const ContrattoPubblicoPage = lazy(() => import("@/features/contratti/pages/ContrattoPubblicoPage"));
const InformativaPrivacyPage = lazy(() => import("@/features/contratti/pages/InformativaPrivacyPage"));
const OffertaPage = lazy(() => import("@/features/area/pages/OffertaPage"));
const ComeLavoriPage = lazy(() => import("@/features/area/pages/ComeLavoriPage"));
const OffertaStampaPage = lazy(() => import("@/features/area/pages/OffertaStampaPage"));
const PosizionamentoPage = lazy(() => import("@/features/area/pages/PosizionamentoPage"));
const BrandPage = lazy(() => import("@/features/area/pages/BrandPage"));
const PianoStoriesPage = lazy(() => import("@/features/area/pages/PianoStoriesPage"));
const ContentSeriesPage = lazy(() => import("@/features/area/pages/ContentSeriesPage"));
const MappaIdeePage = lazy(() => import("@/features/area/pages/MappaIdeePage"));
const ClientiAreaPage = lazy(() => import("@/features/area/pages/ClientiAreaPage"));
const SkoolVideoPage = lazy(() => import("@/features/skool-video/pages/SkoolVideoPage"));
const ConsensoPage = lazy(() => import("@/features/claude/pages/ConsensoPage"));
const CollegaClaudePage = lazy(() => import("@/features/claude/pages/CollegaClaudePage"));
const SkoolVideoDettaglioPage = lazy(() => import("@/features/skool-video/pages/SkoolVideoDettaglioPage"));

function Attesa({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<CaricamentoPagina />}>{children}</Suspense>;
}

/** Link vecchi (Telegram, segnalibri) /onboarding/:id → scheda cliente, tab Onboarding. */
function RedirectOnboarding() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={id ? `/clienti/${id}?tab=onboarding` : "/clienti"} replace />;
}

function RedirectHome() {
  const { session, utente, caricamento } = useAuth();
  if (caricamento) return <SkeletonBlocco />;
  if (!session) return <Navigate to="/auth/login" replace />;
  return <Navigate to={homePerRuolo(utente?.rol ?? null)} replace />;
}

export function AppRoutes() {
  return (
    <Attesa>
      <Routes>
        <Route path="/" element={<RedirectHome />} />
        <Route path="/auth/login" element={<LoginPage />} />
        {/* Compatibilità col vecchio sito: /login → /auth/login */}
        <Route path="/login" element={<Navigate to="/auth/login" replace />} />
        {/* Pubbliche, senza login: il contratto del cliente (la chiave è il token del link) e l'informativa privacy */}
        <Route path="/contratto/:token" element={<ContrattoPubblicoPage />} />
        <Route path="/informativa-privacy" element={<InformativaPrivacyPage />} />
        {/* Consenso OAuth (Claude chiede di collegarsi al Workflow): serve il login, poi si torna qui con la stessa query. */}
        <Route
          path="/oauth/consent"
          element={
            <ProtectedRoute>
              <ConsensoPage />
            </ProtectedRoute>
          }
        />

        {/* Gestionale: team */}
        <Route
          element={
            <ProtectedRoute requiredRole={RUOLI_TEAM}>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/leads" element={<PipelinePage />} />
          <Route path="/pipeline" element={<Navigate to="/leads" replace />} />
          <Route path="/clienti" element={<ClientiPage />} />
          <Route path="/clienti/nuovo" element={<NuovoClientePage />} />
          <Route path="/clienti/:id" element={<SchedaClientePage />} />
          {/* Il vecchio /onboarding ora vive nel tab Onboarding della scheda cliente. */}
          <Route path="/onboarding" element={<Navigate to="/clienti" replace />} />
          <Route path="/onboarding/:id" element={<RedirectOnboarding />} />
          <Route path="/tag" element={<TagPage />} />
          <Route path="/claude" element={<CollegaClaudePage />} />
          <Route path="/errori" element={<ErroriPage />} />
          <Route path="/tendenze" element={<TendenzePage />} />
          <Route
            path="/finance"
            element={
              <ProtectedRoute requiredRole={RUOLI_FINANCE}>
                <FinancePage />
              </ProtectedRoute>
            }
          />
          {/* Modulo Offerte e Contratti: legge chi vede i soldi; inviti e offerte solo l'admin */}
          <Route
            path="/contratti"
            element={
              <ProtectedRoute requiredRole={RUOLI_FINANCE}>
                <ContrattiPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/contratti/nuovo"
            element={
              <ProtectedRoute requiredRole={["admin"]}>
                <NuovoInvitoPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/contratti/:id"
            element={
              <ProtectedRoute requiredRole={RUOLI_FINANCE}>
                <ContrattoDettaglioPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/offerte"
            element={
              <ProtectedRoute requiredRole={["admin"]}>
                <OffertePage />
              </ProtectedRoute>
            }
          />
          {/* Skool (Lezioni e Skool Video): tutto il team, staff compreso (17/10/2026) */}
          <Route path="/lezioni" element={<LezioniPage />} />
          <Route path="/skool-video" element={<SkoolVideoPage />} />
          <Route path="/skool-video/:id" element={<SkoolVideoDettaglioPage />} />
          <Route
            path="/staff"
            element={
              <ProtectedRoute requiredRole={["admin"]}>
                <StaffPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/nuovo"
            element={
              <ProtectedRoute requiredRole={["admin"]}>
                <NuovoStaffPage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Primo accesso del cliente: benvenuto a schermo pieno, fuori dalle shell (video, requisiti, Instagram → onboarding) */}
        <Route
          path="/area/benvenuto"
          element={
            <ProtectedRoute requiredRole={["cliente"]}>
              <BenvenutoPage />
            </ProtectedRoute>
          }
        />

        {/* Area cliente */}
        <Route
          element={
            <ProtectedRoute requiredRole={["cliente"]}>
              <ClientShell />
            </ProtectedRoute>
          }
        >
          <Route path="/area" element={<AreaPage />} />
          <Route path="/area/onboarding" element={<SchedaPage />} />
        </Route>

        {/* Spazio cliente: si apre dopo l'invio della scheda onboarding, navigazione in alto */}
        <Route
          element={
            <ProtectedRoute requiredRole={["cliente"]}>
              <GatePercorso>
                <ClientShell conNav />
              </GatePercorso>
            </ProtectedRoute>
          }
        >
          <Route path="/area/dashboard" element={<DashboardClientePage />} />
          <Route path="/area/percorso" element={<PercorsoClientePage />} />
          <Route path="/area/tendenze" element={<TendenzeClientePage />} />
          <Route path="/area/leve" element={<LeveClientePage />} />
          <Route path="/area/workflow" element={<WorkflowPage />} />
          {/* La pagina Numeri è tolta il 26/11/2026: i vecchi link portano al percorso. */}
          <Route path="/area/pubblicazioni" element={<Navigate to="/area/dashboard" replace />} />
          <Route path="/area/clienti" element={<ClientiAreaPage />} />
          <Route path="/area/stili" element={<StiliPage />} />
          <Route path="/area/laboratorio-video" element={<LaboratorioVideoPage />} />
          {/* Los-editors (beta, 03/12/2026): collegare il proprio Claude Code al metodo. Aperto solo a «Wesley ME». */}
          <Route path="/area/los-editors" element={<LosEditorsPage />} />
          <Route path="/area/crea-idee" element={<CreaIdeePage />} />
          {/* I tre livelli della sezione Idee (30/11/2026): Idea Script (qui sopra), Content Series, Mappa di idee. */}
          <Route path="/area/content-series" element={<ContentSeriesPage />} />
          <Route path="/area/mappa-idee" element={<MappaIdeePage />} />
          <Route path="/area/piano-stories" element={<PianoStoriesPage />} />
          <Route path="/area/coach" element={<WesleyCoachPage />} />
          <Route path="/area/claude" element={<CollegaClaudePage />} />
          {/* Cervello del tuo branding: mappa + quattro sottopagine (i link vecchi /area/avatar e /area/offerta rimandano qui) */}
          <Route path="/area/cervello" element={<CervelloPage />} />
          <Route path="/area/cervello/avatar" element={<AvatarPage />} />
          {/* Dal 25/11/2026 la fase Avatar è una pagina sola (mappa + schede): i link ai singoli avatar di prima tornano lì. */}
          <Route path="/area/cervello/avatar/:id" element={<Navigate to="/area/cervello/avatar" replace />} />
          <Route path="/area/cervello/offerta" element={<OffertaPage />} />
          {/* «Spiegami come lavori» (03/12/2026): l'intervista sul metodo e la banca, dentro la fase Offerta. */}
          <Route path="/area/cervello/offerta/come-lavori" element={<ComeLavoriPage />} />
          {/* Dal 26/11/2026 la fase Offerta è una pagina sola: i link alle singole offerte di prima tornano lì. */}
          <Route path="/area/cervello/offerta/:id" element={<Navigate to="/area/cervello/offerta" replace />} />
          <Route path="/area/cervello/posizionamento" element={<PosizionamentoPage />} />
          <Route path="/area/cervello/brand" element={<BrandPage />} />
          {/* Concorrenti e Marca tolti il 26/11/2026: i vecchi link portano al Posizionamento. */}
          <Route path="/area/cervello/concorrenti" element={<Navigate to="/area/cervello/posizionamento" replace />} />
          <Route path="/area/cervello/clienti" element={<Navigate to="/area/cervello/posizionamento" replace />} />
          <Route path="/area/cervello/kit-brand" element={<Navigate to="/area/cervello/brand" replace />} />
          <Route path="/area/avatar" element={<Navigate to="/area/cervello/avatar" replace />} />
          <Route path="/area/offerta" element={<Navigate to="/area/cervello/offerta" replace />} />
        </Route>

        {/* Vista di stampa dell'offerta: fuori dalle shell (niente sidebar né header), così window.print stampa solo il documento. Cliente e team. */}
        <Route
          path="/stampa/offerta/:id"
          element={
            <ProtectedRoute requiredRole={["cliente", ...RUOLI_TEAM]}>
              <OffertaStampaPage />
            </ProtectedRoute>
          }
        />

        {/* Solo in sviluppo: Laboratorio video e Los-editors con dati finti (?simulazione=1), senza login. */}
        {import.meta.env.DEV ? (
          <Route element={<ClientShell conNav />}>
            <Route path="/dev/laboratorio-video" element={<LaboratorioVideoPage />} />
            <Route path="/dev/los-editors" element={<LosEditorsPage />} />
            <Route path="/dev/collega-claude" element={<CollegaClaudePage />} />
            <Route path="/dev/brand" element={<BrandPage />} />
          </Route>
        ) : null}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Attesa>
  );
}
