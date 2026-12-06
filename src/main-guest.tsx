// main-guest.tsx — Guest Portal entry point (PWA / Capacitor native)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import GuestApp from './components/GuestApp';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <GuestApp />
    </BrowserRouter>
  </StrictMode>,
);
