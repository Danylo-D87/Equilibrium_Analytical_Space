import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import Dashboard from './pages/Dashboard';
import Journal from './pages/Journal';
import { DisplayModeProvider } from './context/DisplayModeContext';
import { UserSettingsProvider } from './context/UserSettingsContext';

function App() {
  return (
    <UserSettingsProvider>
      <DisplayModeProvider>
        <Router>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="journal" element={<Journal />} />
              <Route path="analytics" element={<div className="text-text-muted p-8 uppercase tracking-widest text-center">Analytics Feature Coming Soon</div>} />
            </Route>
          </Routes>
        </Router>
      </DisplayModeProvider>
    </UserSettingsProvider>
  );
}

export default App;
