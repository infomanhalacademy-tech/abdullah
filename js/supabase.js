import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const buildEnv = import.meta.env || {};
const url = buildEnv.VITE_SUPABASE_URL;
const publishableKey = buildEnv.VITE_SUPABASE_PUBLISHABLE_KEY;
export const isSupabaseConfigured = Boolean(url && publishableKey);
export const supabase = isSupabaseConfigured ? createClient(url, publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

