import React, { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { syncFestStateFromSupabase, useFestStore } from '@/store/useFestStore'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { ToastBanner } from '@/components/ui/ToastBanner'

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
const TvResultsPage = lazy(() => import('@/pages/tv/TvResultsPage').then((m) => ({ default: m.TvResultsPage })))
const CodeLetterDeskPage = lazy(() =>
  import('@/pages/coordinator/CodeLetterDeskPage').then((m) => ({ default: m.CodeLetterDeskPage }))
)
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
const AdminChampionsPage = lazy(() => import('@/pages/admin/AdminChampionsPage').then((m) => ({ default: m.AdminChampionsPage })))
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
const MediaWinnerPostersPage = lazy(() => import('@/pages/media/MediaPages').then((m) => ({ default: m.MediaWinnerPostersPage })))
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

// A workspace link or logout can cross into the public site.
function PublicSite() {
  useEffect(() => {
    if (/^\/(admin|leader|judge|media|coordinator|participant)(?:\/|$)/.test(window.location.pathname)) {
      window.location.replace('/')
    } else {
      window.location.reload()
    }
  }, [])
  return null
}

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
      <ToastBanner />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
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
            <Route path="champions" element={<AdminChampionsPage />} />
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
            <Route path="winners" element={<MediaWinnerPostersPage />} />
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
            <Route path="code-letters" element={<CodeLetterDeskPage mode="staff" />} />
          </Route>

          {/* Participant Panel */}
          {/* Code-letter desk: one page, one gateway, nothing else. */}
          <Route path="/letters" element={<DashboardLayout role="code_coordinator" />}>
            <Route index element={<CodeLetterDeskPage />} />
          </Route>

          <Route path="/participant" element={<DashboardLayout role="participant" />}>
            <Route index element={<ParticipantDashboardPage />} />
            <Route path="schedule" element={<ParticipantSchedulePage />} />
            <Route path="certificates" element={<ParticipantCertificatesPage />} />
          </Route>

          {/* TV display: public, no sign-in, one screen per gateway. */}
          <Route path="/tv" element={<TvResultsPage />} />
          <Route path="/tv/:stage" element={<TvResultsPage />} />

          <Route path="*" element={<PublicSite />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
