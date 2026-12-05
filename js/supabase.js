import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const buildEnv = import.meta.env || {};

const url = buildEnv.VITE_SUPABASE_URL;
const anonKey = buildEnv.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey)
  : null;