import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main style={{ fontFamily: 'system-ui', padding: 32 }}>
      <h1>FoundyFit</h1>
      <p>Get active. Level up. Together. — 1.0 is on its way.</p>
    </main>
  </StrictMode>,
);
