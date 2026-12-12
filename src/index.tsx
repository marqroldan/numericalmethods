import React from 'react';
import { createRoot } from 'react-dom/client';

import '@Styles/global.scss';
import App from './App';

const rootContainer = document.getElementById('root');

if (!rootContainer) {
  throw new Error('Unable to find the #root element to mount the application');
}

createRoot(rootContainer).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
