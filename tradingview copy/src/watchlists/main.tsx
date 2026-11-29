import React from 'react';
import ReactDOM from 'react-dom/client';
import { WatchlistsPage } from '../pages/WatchlistsPage';
import '../index.css';

const root = document.getElementById('root');
if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <WatchlistsPage />
    </React.StrictMode>
  );
}
