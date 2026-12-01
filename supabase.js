// Connection to the ClearPlate Supabase project.
//
// These two values are PUBLIC by design — Supabase's "publishable" key is
// meant to live in browser code. What protects the data is the row-level
// security in supabase/schema.sql (only gathering members can see things).
// Never put the "secret" / "service_role" key in this app.
//
// To use a different project, set VITE_SUPABASE_URL and
// VITE_SUPABASE_PUBLISHABLE_KEY in a .env.local file or in Vercel.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || 'https://yyrbptvotqmmjrqpdgxr.supabase.co';
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_HU8a3Iygp07TwD2RYHDbgw_Ou9s9CBI';

export const SUPABASE_URL = url;
export const SUPABASE_KEY = key;

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
});
