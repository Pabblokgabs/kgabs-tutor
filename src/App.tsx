/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Home } from './pages/Home';
import { ClassLogin } from './pages/ClassLogin';
import { Classroom } from './pages/Classroom';
import { isSupabaseConfigured } from './lib/supabase';

export default function App() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 text-slate-900 p-6">
        <h1 className="text-3xl font-bold mb-4">Setup Required</h1>
        <p className="max-w-md text-center text-slate-600">
          This application requires Supabase to be configured. Please set <code className="bg-slate-200 px-1 rounded">VITE_SUPABASE_URL</code> and <code className="bg-slate-200 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> in your <code className="bg-slate-200 px-1 rounded">.env</code> file.
        </p>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/class/:id/login" element={<ClassLogin />} />
        <Route path="/class/:id" element={<Classroom />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
