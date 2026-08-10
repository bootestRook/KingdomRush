import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/App';
import { TowerLabApp } from './app/TowerLabApp';
import './app/app.css';
import './app/towerLab.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('缺少 #root 应用挂载节点');
}

const isTowerLab = window.location.pathname === '/tower-lab';

createRoot(root).render(
  <StrictMode>{isTowerLab ? <TowerLabApp /> : <App />}</StrictMode>,
);
