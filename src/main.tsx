// main.tsx — Multi-portal entry point (Hub + all 3 portals via React Router)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import './index.css';
import AppRoutes from './routes';

function FallbackComponent({ error }: FallbackProps) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div className="min-h-screen bg-[#07090e] flex flex-col items-center justify-center p-8 text-zinc-300">
      <div className="text-red-400 text-lg font-bold mb-2">
        Something went wrong
      </div>
      <pre className="text-xs text-zinc-500 max-w-md overflow-auto">
        {message}
      </pre>
      <button
        onClick={() => window.location.reload()}
        className="mt-4 px-4 py-2 bg-zinc-800 rounded-lg text-sm"
      >
        Reload page
      </button>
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
