import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { GuestRoute, ProtectedRoute } from './components/ProtectedRoute';
import { AdminDashboardPage, CreateEventPage, UpdateEventPage } from './pages/AdminPages';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { EventDetailsPage } from './pages/EventDetailsPage';
import { EventsPage } from './pages/EventsPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<EventsPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="events/:id" element={<EventDetailsPage />} />
          <Route path="bookings" element={<MyBookingsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route element={<ProtectedRoute role="ADMIN" />}>
            <Route path="admin" element={<AdminDashboardPage />} />
            <Route path="admin/events/new" element={<CreateEventPage />} />
            <Route path="admin/events/:id/edit" element={<UpdateEventPage />} />
          </Route>
        </Route>
      </Route>
      <Route
        path="*"
        element={
          <main>
            <h1>Page not found</h1>
          </main>
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
