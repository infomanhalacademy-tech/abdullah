import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const buildEnv = import.meta.env || {};

const fallbackUrl = "https://yfwndkytwmdtfbkphcms.supabase.co";
const fallbackPublishableKey = "sb_publishable_uAxy9kzem_StInFowbYV9g_nJyA2m1d";

const url = buildEnv.VITE_SUPABASE_URL || fallbackUrl;
const publishableKey =
  buildEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
  buildEnv.VITE_SUPABASE_ANON_KEY ||
  fallbackPublishableKey;

export const isSupabaseConfigured = Boolean(url && publishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(url, publishableKey)
  : null;