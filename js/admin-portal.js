import { supabase } from "./supabase.js";
import { bindSignOut, makeElement, requireRole, setText } from "./auth.js";

(async function init() {
const session = await requireRole(["admin"]);
if (session) {
  bindSignOut();
  setText(document.querySelector("#user-email"), session.user.email);
  await Promise.all([loadMaterials(), loadAudit()]);
}
async function loadMaterials() {
  const container = document.querySelector("#pending-materials");
  const { data, error } = await supabase.from("academy_learning_materials")
    .select("id,title,description,resource_url,status,created_at,academy_groups(name)")
    .eq("status", "pending").order("created_at", { ascending: true });
  if (error) { container.textContent = "Jadwalka agabka wali lama dejin."; setText(document.querySelector("#pending-count"), "—"); return; }
  setText(document.querySelector("#pending-count"), data.length);
  if (!data.length) { container.textContent = "Ma jiro agab sugaya ansixin."; return; }
  container.className = ""; container.replaceChildren();
  for (const item of data) {
    const row = makeElement("article", "portal-item");
    const copy = makeElement("div"); copy.append(makeElement("h3", "", item.title), makeElement("p", "", (item.academy_groups && item.academy_groups.name || "Koox") + " · " + item.description));
    const link = makeElement("a", "button button-outline", "Eeg agabka ↗"); link.href = item.resource_url; link.target = "_blank"; link.rel = "noopener noreferrer";
    const actions = makeElement("div", "portal-item-actions"); actions.append(link);
    for (const decision of [["published", "Ansixi"], ["draft", "Ku celi qabyo"]]) {
      const button = makeElement("button", "button button-primary", decision[1]); button.type = "button";
      button.addEventListener("click", async () => {
        const reason = window.prompt("Geli sababta go’aanka (ugu yaraan 5 xaraf):");
        if (!reason || reason.trim().length < 5) return;
        button.disabled = true;
        const { error: reviewError } = await supabase.rpc("review_learning_material", { p_material_id: item.id, p_status: decision[0], p_reason: reason.trim() });
        if (reviewError) { button.disabled = false; setText(document.querySelector("#portal-notice"), "Go’aanka lama kaydin."); return; }
        setText(document.querySelector("#portal-notice"), "Go’aanka agabka waa la kaydiyey.");
        await loadMaterials(); await loadAudit();
      });
      actions.append(button);
    }
    row.append(copy, actions); container.append(row);
  }
}
async function loadAudit() {
  const container = document.querySelector("#audit-events");
  const { data, error } = await supabase.from("academy_audit_events").select("action,target_id,reason,details,created_at").order("created_at", { ascending: false }).limit(25);
  if (error) { container.textContent = "Audit-ku wali lama dejin."; setText(document.querySelector("#audit-count"), "—"); return; }
  setText(document.querySelector("#audit-count"), data.length);
  if (!data.length) { container.textContent = "Weli ma jiraan hawlo audit ah."; return; }
  container.className = ""; container.replaceChildren();
  for (const event of data) {
    const row = makeElement("article", "portal-item");
    const copy = makeElement("div");
    const date = new Intl.DateTimeFormat("so-SO", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.created_at));
    copy.append(makeElement("h3", "", event.action.replaceAll("_", " ")), makeElement("p", "", date + " · " + (event.target_id || "")), makeElement("p", "", event.reason || "Sabab lama kaydin"));
    row.append(copy); container.append(row);
  }
}
document.querySelector("#assign-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const feedback = document.querySelector("#assign-feedback");
  const { error } = await supabase.rpc("assign_student_registration", {
    p_registration_id: values.get("registration_id"), p_student_user_id: values.get("student_user_id"), p_reason: String(values.get("reason")).trim()
  });
  feedback.textContent = error ? "Akawnka lama xidhin. Hubi labada aqoonsi, doorka student ee Supabase Auth, iyo sababta." : "Codsiga iyo akoonka waa la isku xidhay.";
  if (!error) { form.reset(); await loadAudit(); }
});
})();

