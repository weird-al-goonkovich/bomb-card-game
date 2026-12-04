import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { DragProvider } from './context/DragContext';
import { PixelCursor } from './components/PixelCursor';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DragProvider>
      <App />
      <PixelCursor />
    </DragProvider>
  </React.StrictMode>
);
