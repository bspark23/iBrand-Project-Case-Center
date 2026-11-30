import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './shell/App.jsx';
import { loadAll } from './shared/dataStore.js';
import './styles.css';

// Load everything from the server once, before the first page is drawn.
loadAll();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
