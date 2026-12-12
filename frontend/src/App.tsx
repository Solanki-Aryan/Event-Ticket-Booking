import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<Layout />}>
        <Route path="/" element={<main><h1>Event Ticket Booking</h1></main>} />
      </Route>
      <Route path="*" element={<main><h1>Page not found</h1></main>} />
    </Routes>
  );
}
