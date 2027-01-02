import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { IS_TAPTAP } from './channel';
import { TrialPrivacyGate } from './components/TrialPrivacy';
import './styles.css';
import './trial-privacy.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {IS_TAPTAP ? <TrialPrivacyGate><App /></TrialPrivacyGate> : <App />}
  </React.StrictMode>
);
