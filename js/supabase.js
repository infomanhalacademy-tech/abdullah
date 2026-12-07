import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const buildEnv = import.meta.env || {};

const fallbackUrl = "https://yfwndkytwmdtfbkphcms.supabase.co";
const fallbackPublishableKey = "sb_publishable_uAxy9kzem_StInFowbYV9g_nJyA2m1d";

const configuredUrl = buildEnv.VITE_SUPABASE_URL || fallbackUrl;
const url = configuredUrl
  .replace(/\/rest\/v1\/?$/, "")
  .replace(/\/+$/, "");
const publishableKey =
  buildEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
  buildEnv.VITE_SUPABASE_ANON_KEY ||
  fallbackPublishableKey;

const hasValidPublishableKey =
  publishableKey.startsWith("sb_publishable_") ||
  publishableKey.startsWith("eyJ");

export const isSupabaseConfigured = Boolean(url && hasValidPublishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(url, publishableKey)
  : null;