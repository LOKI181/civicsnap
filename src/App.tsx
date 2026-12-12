import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppShell, ScrollToTop } from '@/components/layout';
import { Skeleton } from '@/components/ui';
import { HomePage } from '@/pages/HomePage';
import { ThemeProvider } from '@/context/ThemeContext';

// Route-level splitting keeps Leaflet, the report wizard and the reviewer
// console out of the first mobile paint.
const FeedPage = lazy(() =>
  import('@/pages/FeedPage').then((module) => ({ default: module.FeedPage })),
);
const ReportPage = lazy(() =>
  import('@/pages/ReportPage').then((module) => ({ default: module.ReportPage })),
);
const IssueDetailPage = lazy(() =>
  import('@/pages/IssueDetailPage').then((module) => ({ default: module.IssueDetailPage })),
);
const AdminPage = lazy(() =>
  import('@/pages/AdminPage').then((module) => ({ default: module.AdminPage })),
);
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
);

function RouteFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-3 h-9 w-2/3" />
      <Skeleton className="mt-2 h-4 w-1/2" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

function SuspenseRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
}

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route
            path="feed"
            element={
              <SuspenseRoute>
                <FeedPage />
              </SuspenseRoute>
            }
          />
          <Route
            path="report"
            element={
              <SuspenseRoute>
                <ReportPage />
              </SuspenseRoute>
            }
          />
          <Route
            path="issues/:id"
            element={
              <SuspenseRoute>
                <IssueDetailPage />
              </SuspenseRoute>
            }
          />
          <Route
            path="admin"
            element={
              <SuspenseRoute>
                <AdminPage />
              </SuspenseRoute>
            }
          />
          <Route
            path="*"
            element={
              <SuspenseRoute>
                <NotFoundPage />
              </SuspenseRoute>
            }
          />
        </Route>
      </Routes>
      <Toaster
        position="top-center"
        closeButton
        richColors={false}
        toastOptions={{
          style: {
            background: 'var(--color-paper)',
            border: '2px solid var(--color-ink)',
            borderRadius: '12px',
            color: 'var(--color-ink)',
            boxShadow: 'var(--shadow-stamp)',
            fontSize: '13px',
          },
        }}
      />
      </BrowserRouter>
    </ThemeProvider>
  );
}
