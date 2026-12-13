import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { PageSkeleton } from './components/ui';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Memory = lazy(() => import('./pages/Memory'));
const Documents = lazy(() => import('./pages/Documents'));
const Handover = lazy(() => import('./pages/Handover'));
const Vendors = lazy(() => import('./pages/Vendors'));
const Events = lazy(() => import('./pages/Events'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Settings = lazy(() => import('./pages/Settings'));
const Members = lazy(() => import('./pages/Members'));

const page = (C) => (
  <Suspense fallback={<PageSkeleton />}>
    <C />
  </Suspense>
);

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={page(Dashboard)} />
        <Route path="memory" element={page(Memory)} />
        <Route path="documents" element={page(Documents)} />
        <Route path="handover" element={page(Handover)} />
        <Route path="vendors" element={page(Vendors)} />
        <Route path="events" element={page(Events)} />
        <Route path="analytics" element={page(Analytics)} />
        <Route path="settings" element={page(Settings)} />
        <Route path="members" element={page(Members)} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
