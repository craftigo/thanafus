import React, { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import { isLocalHostEnvironment } from '@/utils/hostGuard'
import { syncFestStateFromSupabase, useFestStore } from '@/store/useFestStore'
import { PublicLayout } from '@/layouts/PublicLayout'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { OpeningCurtain } from '@/components/motion/OpeningCurtain'
import { ToastBanner } from '@/components/ui/ToastBanner'

// Lazy-loaded public pages
const HomePage = lazy(() => import('@/pages/public/HomePage').then((m) => ({ default: m.HomePage })))
const AboutPage = lazy(() => import('@/pages/public/InfoPages').then((m) => ({ default: m.AboutPage })))
const ThemePage = lazy(() => import('@/pages/public/InfoPages').then((m) => ({ default: m.ThemePage })))
const RulesPage = lazy(() => import('@/pages/public/InfoPages').then((m) => ({ default: m.RulesPage })))
const CommitteePage = lazy(() => import('@/pages/public/InfoPages').then((m) => ({ default: m.CommitteePage })))
const CommitteeProfilePage = lazy(() => import('@/pages/public/CommitteeProfilePage').then((m) => ({ default: m.CommitteeProfilePage })))
const DownloadsPage = lazy(() => import('@/pages/public/InfoPages').then((m) => ({ default: m.DownloadsPage })))
const ContactPage = lazy(() => import('@/pages/public/InfoPages').then((m) => ({ default: m.ContactPage })))
const FaqPage = lazy(() => import('@/pages/public/InfoPages').then((m) => ({ default: m.FaqPage })))

const EventsListPage = lazy(() => import('@/pages/public/EventsPages').then((m) => ({ default: m.EventsListPage })))
const EventDetailPage = lazy(() => import('@/pages/public/EventsPages').then((m) => ({ default: m.EventDetailPage })))
const SchedulePage = lazy(() => import('@/pages/public/SchedulePage').then((m) => ({ default: m.SchedulePage })))
const LiveCenterPage = lazy(() => import('@/pages/public/EventsPages').then((m) => ({ default: m.LiveCenterPage })))

const ResultsListPage = lazy(() => import('@/pages/public/ResultsLeaderboardPages').then((m) => ({ default: m.ResultsListPage })))
const EventResultDetailPage = lazy(() => import('@/pages/public/ResultsLeaderboardPages').then((m) => ({ default: m.EventResultDetailPage })))
const LeaderboardPage = lazy(() => import('@/pages/public/ResultsLeaderboardPages').then((m) => ({ default: m.LeaderboardPage })))
const LeaderboardAnalyticsPage = lazy(() => import('@/pages/public/ResultsLeaderboardPages').then((m) => ({ default: m.LeaderboardAnalyticsPage })))

const CollegesDirectoryPage = lazy(() => import('@/pages/public/CollegesGalleryNewsPages').then((m) => ({ default: m.CollegesDirectoryPage })))
const CollegeDetailPage = lazy(() => import('@/pages/public/CollegesGalleryNewsPages').then((m) => ({ default: m.CollegeDetailPage })))
const GalleryPage = lazy(() => import('@/pages/public/CollegesGalleryNewsPages').then((m) => ({ default: m.GalleryPage })))
const GalleryAlbumDetailPage = lazy(() => import('@/pages/public/CollegesGalleryNewsPages').then((m) => ({ default: m.GalleryAlbumDetailPage })))
const UpdatesPage = lazy(() => import('@/pages/public/CollegesGalleryNewsPages').then((m) => ({ default: m.UpdatesPage })))
const NewsDetailPage = lazy(() => import('@/pages/public/CollegesGalleryNewsPages').then((m) => ({ default: m.NewsDetailPage })))

const DemoLoginPage = lazy(() => import('@/pages/public/DemoLoginPage').then((m) => ({ default: m.DemoLoginPage })))
const CandidatePage = lazy(() => import('@/pages/public/CandidatePage').then((m) => ({ default: m.CandidatePage })))
const TvDisplayPage = lazy(() => import('@/pages/public/TvAndKioskPages').then((m) => ({ default: m.TvDisplayPage })))
const KioskModePage = lazy(() => import('@/pages/public/TvAndKioskPages').then((m) => ({ default: m.KioskModePage })))

// Admin pages
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminCorePages').then((m) => ({ default: m.AdminDashboardPage })))
const AdminCollegesPage = lazy(() => import('@/pages/admin/AdminCorePages').then((m) => ({ default: m.AdminCollegesPage })))
const AdminEventsPage = lazy(() => import('@/pages/admin/AdminCorePages').then((m) => ({ default: m.AdminEventsPage })))
const AdminRegistrationsPage = lazy(() => import('@/pages/admin/AdminCorePages').then((m) => ({ default: m.AdminRegistrationsPage })))
const AdminScheduleManagerPage = lazy(() => import('@/pages/admin/AdminScheduleManagerPage').then((m) => ({ default: m.AdminScheduleManagerPage })))
const AdminJudgesPage = lazy(() => import('@/pages/admin/AdminScheduleAndJudgesPages').then((m) => ({ default: m.AdminJudgesPage })))
const AdminResultsPage = lazy(() => import('@/pages/admin/AdminResultsAndAdvancedPages').then((m) => ({ default: m.AdminResultsPage })))
const AdminScannerPage = lazy(() => import('@/pages/admin/AdminResultsAndAdvancedPages').then((m) => ({ default: m.AdminScannerPage })))
const AdminVersionsPage = lazy(() => import('@/pages/admin/AdminResultsAndAdvancedPages').then((m) => ({ default: m.AdminVersionsPage })))
const AdminPenaltiesPage = lazy(() => import('@/pages/admin/AdminResultsAndAdvancedPages').then((m) => ({ default: m.AdminPenaltiesPage })))
const AdminIdCardDesignerPage = lazy(() => import('@/pages/admin/AdminResultsAndAdvancedPages').then((m) => ({ default: m.AdminIdCardDesignerPage })))
const AdminAppealsPage = lazy(() => import('@/pages/admin/AdminResultsAndAdvancedPages').then((m) => ({ default: m.AdminAppealsPage })))
const AdminReportsPage = lazy(() => import('@/pages/admin/AdminResultsAndAdvancedPages').then((m) => ({ default: m.AdminReportsPage })))
const AdminSettingsPage = lazy(() => import('@/pages/admin/AdminResultsAndAdvancedPages').then((m) => ({ default: m.AdminSettingsPage })))
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminExtendedPages').then((m) => ({ default: m.AdminUsersPage })))
const AdminIntelligencePage = lazy(() => import('@/pages/admin/AdminExtendedPages').then((m) => ({ default: m.AdminIntelligencePage })))
const AdminCertificatesPage = lazy(() => import('@/pages/admin/AdminExtendedPages').then((m) => ({ default: m.AdminCertificatesPage })))
const AdminCommitteesSupportPage = lazy(() => import('@/pages/admin/AdminCommitteesPage').then((m) => ({ default: m.AdminCommitteesPage })))
const AdminParticipationLimitsPage = lazy(() => import('@/pages/admin/AdminExtendedPages').then((m) => ({ default: m.AdminParticipationLimitsPage })))
const AdminCodeLettersPage = lazy(() => import('@/pages/admin/AdminCodeLettersPage').then((m) => ({ default: m.AdminCodeLettersPage })))
const AdminPasswordsPage = lazy(() => import('@/pages/admin/AdminPasswordsPage').then((m) => ({ default: m.AdminPasswordsPage })))

// Leader pages
const LeaderDashboardPage = lazy(() => import('@/pages/leader/LeaderPages').then((m) => ({ default: m.LeaderDashboardPage })))
const LeaderParticipantsPage = lazy(() => import('@/pages/leader/LeaderPages').then((m) => ({ default: m.LeaderParticipantsPage })))
const LeaderStudentsPage = lazy(() => import('@/pages/leader/LeaderPages').then((m) => ({ default: m.LeaderStudentsPage })))
const LeaderRegisterEventPage = lazy(() => import('@/pages/leader/LeaderPages').then((m) => ({ default: m.LeaderRegisterEventPage })))
const LeaderEntriesPage = lazy(() => import('@/pages/leader/LeaderPages').then((m) => ({ default: m.LeaderEntriesPage })))
const LeaderAppealsPage = lazy(() => import('@/pages/leader/LeaderPages').then((m) => ({ default: m.LeaderAppealsPage })))
const LeaderCertificatesPage = lazy(() => import('@/pages/leader/LeaderPages').then((m) => ({ default: m.LeaderCertificatesPage })))
const LeaderIdCardsPage = lazy(() => import('@/pages/leader/LeaderPages').then((m) => ({ default: m.LeaderIdCardsPage })))

// Judge pages
const JudgeDashboardPage = lazy(() => import('@/pages/judge/JudgePages').then((m) => ({ default: m.JudgeDashboardPage })))
const JudgeScoringPage = lazy(() => import('@/pages/judge/JudgePages').then((m) => ({ default: m.JudgeScoringPage })))
const JudgeHistoryPage = lazy(() => import('@/pages/judge/JudgePages').then((m) => ({ default: m.JudgeHistoryPage })))

// Media pages
const MediaDashboardPage = lazy(() => import('@/pages/media/MediaPages').then((m) => ({ default: m.MediaDashboardPage })))
const MediaGalleryPage = lazy(() => import('@/pages/media/MediaPages').then((m) => ({ default: m.MediaGalleryPage })))
const MediaNewsPage = lazy(() => import('@/pages/media/MediaPages').then((m) => ({ default: m.MediaNewsPage })))
const MediaCoveragePage = lazy(() => import('@/pages/media/MediaPages').then((m) => ({ default: m.MediaCoveragePage })))

// Coordinator pages
const CoordinatorDashboardPage = lazy(() => import('@/pages/coordinator/CoordinatorPages').then((m) => ({ default: m.CoordinatorDashboardPage })))
const CoordinatorKanbanPage = lazy(() => import('@/pages/coordinator/CoordinatorPages').then((m) => ({ default: m.CoordinatorKanbanPage })))
const CoordinatorCheckInPage = lazy(() => import('@/pages/coordinator/CoordinatorPages').then((m) => ({ default: m.CoordinatorCheckInPage })))
const CoordinatorStagesPage = lazy(() => import('@/pages/coordinator/CoordinatorPages').then((m) => ({ default: m.CoordinatorStagesPage })))

// Participant pages
const ParticipantDashboardPage = lazy(() => import('@/pages/participant/ParticipantPages').then((m) => ({ default: m.ParticipantDashboardPage })))
const ParticipantSchedulePage = lazy(() => import('@/pages/participant/ParticipantPages').then((m) => ({ default: m.ParticipantSchedulePage })))
const ParticipantCertificatesPage = lazy(() => import('@/pages/participant/ParticipantPages').then((m) => ({ default: m.ParticipantCertificatesPage })))

const RouteFallback: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center text-xs uppercase tracking-[0.25em] text-[#D3AE72]">
    Loading THANAFUS Module...
  </div>
)

const NotFoundPage: React.FC = () => (
  <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 space-y-4">
    <p className="font-display text-6xl font-extrabold text-[#D3AE72]">404</p>
    <h1 className="font-heading text-2xl font-bold">Page Not Found</h1>
    <Link to="/" className="rounded-full bg-[#D3AE72] text-[#101C19] px-6 py-2.5 text-xs font-semibold">
      Return to Festival Home
    </Link>
  </div>
)

export function App() {
  useEffect(() => {
    void (async () => {
      await syncFestStateFromSupabase()
      // An entry kept on this phone while the browser was signed in as something other
      // than its college is offered to the database again on every load, so it lands as
      // soon as the right sign-in is in place.
      void useFestStore.getState().resumePendingRegistrations()
    })()
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        // The tick asks the database for the row's version only; the payload is
        // downloaded when that number moves. See fetchStateVersion.
        syncFestStateFromSupabase()
      }
    }, 20000)

    return () => clearInterval(interval)
  }, [])

  return (
    <BrowserRouter>
      <OpeningCurtain />
      <ToastBanner />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public Routes */}
          <Route element={<PublicLayout />}>
            <Route
              path="/"
              element={isLocalHostEnvironment() ? <HomePage /> : <Navigate to="/login" replace />}
            />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/theme" element={<ThemePage />} />
            <Route path="/events" element={<EventsListPage />} />
            <Route path="/events/:id" element={<EventDetailPage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/live" element={<LiveCenterPage />} />
            <Route path="/results" element={<ResultsListPage />} />
            <Route path="/results/:eventId" element={<EventResultDetailPage />} />
            <Route path="/candidate" element={<CandidatePage />} />
            <Route path="/candidate/:chestNo" element={<CandidatePage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/leaderboard/analytics" element={<LeaderboardAnalyticsPage />} />
            <Route path="/colleges" element={<CollegesDirectoryPage />} />
            <Route path="/colleges/:id" element={<CollegeDetailPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/gallery/:albumId" element={<GalleryAlbumDetailPage />} />
            <Route path="/updates" element={<UpdatesPage />} />
            <Route path="/news/:id" element={<NewsDetailPage />} />
            <Route path="/downloads" element={<DownloadsPage />} />
            <Route path="/rules" element={<RulesPage />} />
            <Route path="/committee" element={<CommitteePage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/login" element={<DemoLoginPage />} />
            <Route path="/demo" element={<DemoLoginPage />} />
          </Route>

          {/* Standalone Display Routes */}
          <Route path="/committee/:slug" element={<CommitteeProfilePage />} />
          <Route path="/tv" element={<TvDisplayPage />} />
          <Route path="/kiosk" element={<KioskModePage />} />

          {/* Super Admin Panel */}
          <Route path="/admin" element={<DashboardLayout role="super_admin" />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="colleges" element={<AdminCollegesPage />} />
            <Route path="events" element={<AdminEventsPage />} />
            <Route path="limits" element={<AdminParticipationLimitsPage />} />
            <Route path="registrations" element={<AdminRegistrationsPage />} />
            <Route path="schedule-manager" element={<AdminScheduleManagerPage />} />
            <Route path="code-letters" element={<AdminCodeLettersPage />} />
            <Route path="judges" element={<AdminJudgesPage />} />
            <Route path="results" element={<AdminResultsPage />} />
            <Route path="scanner" element={<AdminScannerPage />} />
            <Route path="versions" element={<AdminVersionsPage />} />
            <Route path="penalties" element={<AdminPenaltiesPage />} />
            <Route path="id-cards" element={<AdminIdCardDesignerPage />} />
            <Route path="appeals" element={<AdminAppealsPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="passwords" element={<AdminPasswordsPage />} />
            <Route path="intelligence" element={<AdminIntelligencePage />} />
            <Route path="certificates" element={<AdminCertificatesPage />} />
            <Route path="support" element={<AdminCommitteesSupportPage />} />
          </Route>

          {/* College Leader Panel */}
          <Route path="/leader" element={<DashboardLayout role="college_leader" />}>
            <Route index element={<LeaderDashboardPage />} />
            <Route path="participants" element={<LeaderParticipantsPage />} />
            <Route path="students" element={<LeaderStudentsPage />} />
            <Route path="register" element={<LeaderRegisterEventPage />} />
            <Route path="entries" element={<LeaderEntriesPage />} />
            <Route path="appeals" element={<LeaderAppealsPage />} />
            <Route path="certificates" element={<LeaderCertificatesPage />} />
            <Route path="id-cards" element={<LeaderIdCardsPage />} />
          </Route>

          {/* Judge Panel */}
          <Route path="/judge" element={<DashboardLayout role="judge" />}>
            <Route index element={<JudgeDashboardPage />} />
            <Route path="scoring" element={<JudgeScoringPage />} />
            <Route path="history" element={<JudgeHistoryPage />} />
          </Route>

          {/* Media Team Panel */}
          <Route path="/media" element={<DashboardLayout role="media_team" />}>
            <Route index element={<MediaDashboardPage />} />
            <Route path="gallery" element={<MediaGalleryPage />} />
            <Route path="news" element={<MediaNewsPage />} />
            <Route path="coverage" element={<MediaCoveragePage />} />
          </Route>

          {/* Coordinator Panel */}
          <Route path="/coordinator" element={<DashboardLayout role="coordinator" />}>
            <Route index element={<CoordinatorDashboardPage />} />
            <Route path="tasks" element={<CoordinatorKanbanPage />} />
            <Route path="checkin" element={<CoordinatorCheckInPage />} />
            <Route path="stages" element={<CoordinatorStagesPage />} />
          </Route>

          {/* Participant Panel */}
          <Route path="/participant" element={<DashboardLayout role="participant" />}>
            <Route index element={<ParticipantDashboardPage />} />
            <Route path="schedule" element={<ParticipantSchedulePage />} />
            <Route path="certificates" element={<ParticipantCertificatesPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
