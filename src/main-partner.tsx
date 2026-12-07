// main-partner.tsx — Partner Portal entry point (desktop)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import PartnerConsole from './components/PartnerConsole';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <PartnerConsole />
    </BrowserRouter>
  </StrictMode>,
);
