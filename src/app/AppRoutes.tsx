import { lazy } from 'react';
import { Route, Routes } from 'react-router';
import { AppShell } from './AppShell';

const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage'));
const PathPage = lazy(() => import('../features/path/PathPage'));
const TracksPage = lazy(() => import('../features/tracks/TracksPage'));
const TrackPage = lazy(() => import('../features/tracks/TrackPage'));
const LessonPage = lazy(() => import('../features/lesson/LessonPage'));
const ToolsPage = lazy(() => import('../features/tools/ToolsPage'));
const ToolPage = lazy(() => import('../features/tools/ToolPage'));
const GlossaryPage = lazy(() => import('../features/glossary/GlossaryPage'));
const TermPage = lazy(() => import('../features/glossary/TermPage'));
const BookmarksPage = lazy(() => import('../features/bookmarks/BookmarksPage'));
const MePage = lazy(() => import('../features/me/MePage'));
const LabsPage = lazy(() => import('../features/labs/LabsPage'));
const LabPage = lazy(() => import('../features/labs/LabPage'));
const ExamPage = lazy(() => import('../features/exam/ExamPage'));
const NotFoundPage = lazy(() => import('../features/shared/NotFoundPage'));

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="path" element={<PathPage />} />
        <Route path="tracks" element={<TracksPage />} />
        <Route path="tracks/:trackId" element={<TrackPage />} />
        <Route path="tracks/:trackId/:lessonId" element={<LessonPage />} />
        <Route path="labs" element={<LabsPage />} />
        <Route path="labs/:labId" element={<LabPage />} />
        <Route path="exam" element={<ExamPage />} />
        <Route path="tools" element={<ToolsPage />} />
        <Route path="tools/:toolId" element={<ToolPage />} />
        <Route path="glossary" element={<GlossaryPage />} />
        <Route path="glossary/:termId" element={<TermPage />} />
        <Route path="bookmarks" element={<BookmarksPage />} />
        <Route path="me" element={<MePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
