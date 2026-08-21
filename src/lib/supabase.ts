import { createClient } from '@supabase/supabase-js';

// We fall back to empty strings here to avoid crashing the app on startup.
// We will show a friendly UI to prompt for these if missing.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Provide a placeholder URL if missing to prevent the app from crashing on import.
// The `isSupabaseConfigured` check in App.tsx will prevent actual usage if unconfigured.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co', 
  supabaseKey || 'placeholder'
);

export const isSupabaseConfigured = () => {
    return supabaseUrl.length > 0 && supabaseKey.length > 0;
};
