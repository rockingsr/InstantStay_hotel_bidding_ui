// main.tsx — Multi-portal entry point (supports standalone portal isolation or multi-portal Launch Hub)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import './index.css';
import AppRoutes from './routes';

function FallbackComponent({ error }: FallbackProps) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-8 text-[#1C1917]">
      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-6 max-w-md w-full text-center shadow-sm space-y-3">
        <div className="text-[#C25E3A] text-lg font-serif font-bold">
          Something went wrong
        </div>
        <pre className="text-xs text-[#57534E] bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 max-w-full overflow-auto text-left">
          {message}
        </pre>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2.5 bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold rounded-xl text-xs transition"
        >
          Reload page
        </button>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary FallbackComponent={FallbackComponent}>
        <AppRoutes />
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
);
