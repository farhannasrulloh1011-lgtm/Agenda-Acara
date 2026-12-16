// src/App.jsx — shell aplikasi: Router + rute Lapisan 1 & Lapisan 2
// Mode klasik single-event tetap tersedia di /legacy (kompatibilitas penuh
// dengan test suite lama) hingga seluruh modul paripurna selesai dibangun.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import EventsDirectory from './pages/EventsDirectory';
import EventWorkspace from './pages/EventWorkspace';
import ReportsArchive from './pages/ReportsArchive';
import BackupSettings from './pages/BackupSettings';
import LegacyWorkspace from './legacy/LegacyWorkspace';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Mode klasik (single-event, localStorage) */}
        <Route path="/legacy" element={<LegacyWorkspace />} />

        {/* Lapisan 1: navigasi global */}
        <Route
          element={
            <ThemeProvider>
              <MainLayout />
            </ThemeProvider>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/kegiatan" element={<EventsDirectory />} />
          <Route path="/laporan" element={<ReportsArchive />} />
          <Route path="/backup" element={<BackupSettings />} />

          {/* Lapisan 2: workspace kegiatan */}
          <Route path="/kegiatan/:id" element={<EventWorkspace />} />
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
