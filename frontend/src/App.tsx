import { Route, Routes } from 'react-router-dom';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<main><h1>Event Ticket Booking</h1></main>} />
      <Route path="*" element={<main><h1>Page not found</h1></main>} />
    </Routes>
  );
}
