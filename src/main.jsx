import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { migrateLegacyIfNeeded } from './services/migrationService';

// Migrasi otomatis data lama (localStorage 'agenda-acara:v1' → IndexedDB)
// saat aplikasi pertama dibuka. Aman di lingkungan tanpa IndexedDB (jsdom).
migrateLegacyIfNeeded().catch(() => {});

createRoot(document.getElementById('root')).render(<App />);
