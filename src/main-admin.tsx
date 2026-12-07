// main-admin.tsx — Admin Portal entry point (desktop)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import AdminDashboard from './components/AdminDashboard';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AdminDashboard />
    </BrowserRouter>
  </StrictMode>,
);
