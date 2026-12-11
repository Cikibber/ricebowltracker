import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import LandingPage from '../../src/pages/public/LandingPage';
import StatusPage from '../../src/pages/public/StatusPage';

createRoot(document.getElementById('root') as HTMLElement).render(
  <BrowserRouter>
    <Routes>
      <Route path="/status" element={<StatusPage />} />
      <Route path="*" element={<LandingPage />} />
    </Routes>
  </BrowserRouter>,
);
