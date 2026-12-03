import { isSupabaseConfigured, supabase } from "./supabase.js";

export async function requireRole(allowedRoles) {
  const notice = document.querySelector("#portal-notice");
  if (!isSupabaseConfigured || !supabase) {
    if (notice) notice.textContent = "Xiriirka Supabase lama habayn.";
    return null;
  }
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) {
    window.location.replace("../login.html");
    return null;
  }
  const role = data.session.user.app_metadata && data.session.user.app_metadata.role;
  if (!allowedRoles.includes(role)) {
    if (notice) notice.textContent = "Akoonkani ma laha oggolaanshaha qaybtan. Haddii aad u baahan tahay door, la xiriir maamulka.";
    document.querySelectorAll("[data-private]").forEach(node => { node.hidden = true; });
    return null;
  }
  return data.session;
}

export function bindSignOut() {
  const button = document.querySelector("#sign-out");
  if (!button || !supabase) return;
  button.addEventListener("click", async () => {
    button.disabled = true;
    const { error } = await supabase.auth.signOut();
    if (error) {
      const notice = document.querySelector("#portal-notice");
      if (notice) notice.textContent = "Si ammaan ah loogama bixi karin. Mar kale isku day.";
      button.disabled = false;
      return;
    }
    window.location.replace("../login.html");
  });
}

export function setText(node, value) { if (node) node.textContent = value == null ? "" : String(value); }
export function makeElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}
export const registrationLabels = { "Cusub": "Cusub", "Dib loo eegayo": "Dib loo eegayo", "La aqbalay": "La aqbalay", "La diiday": "La diiday" };

