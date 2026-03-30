import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://fgdvxtvnajeogppuwnvj.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZnZHZ4dHZuYWplb2dwcHV3bnZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI5NzgyNDAsImV4cCI6MjA4ODU1NDI0MH0.IOAb6Ft6mts0AvZd14VsEHYqprG1-vvzitf8Bg2dLgU";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});
