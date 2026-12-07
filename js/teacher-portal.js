import { supabase } from "./supabase.js";
import { bindSignOut, makeElement, requireRole, setText } from "./auth.js";


(async function init() {
const session = await requireRole(["teacher"]);
const groupsSelect = document.querySelector("#material-form select[name='group_id']");
if (session) { bindSignOut(); setText(document.querySelector("#user-email"), session.user.email); await loadGroups(); await loadMaterials(); }
async function loadGroups() {
  const container = document.querySelector("#teacher-groups");
  const { data, error } = await supabase.from("academy_groups").select("id,name,department,teacher_user_id").eq("teacher_user_id", session.user.id).order("name");
  if (error) { container.textContent = "Kooxaha wali lama dejin."; return; }
  if (!data.length) { container.textContent = "Kooxo waxbarasho wali laguma qoondeyn akoonkan."; return; }
  container.className = ""; container.replaceChildren();
  for (const group of data) {
    const count = await supabase.from("academy_group_members").select("registration_id", { count: "exact", head: true }).eq("group_id", group.id);
    const row = makeElement("article", "portal-item");
    row.append(makeElement("div", "", group.name + " · " + group.department), makeElement("span", "portal-status", (count.count || 0) + " arday"));
    const viewButton = makeElement("button", "button button-outline", "Eeg ardayda"); viewButton.type = "button";
    viewButton.addEventListener("click", () => loadRoster(group.id, group.name));
    row.append(viewButton); container.append(row);
    const option = makeElement("option", "", group.name); option.value = group.id; groupsSelect.append(option);
  }
}
async function loadRoster(groupId, groupName) {
  const container = document.querySelector("#group-roster");
  const { data, error } = await supabase.rpc("get_teacher_group_students", { p_group_id: groupId });
  if (error) { container.textContent = "Liiska ardayda kooxda lama soo rari karin."; return; }
  if (!data.length) { container.textContent = "Kooxda " + groupName + " wali arday looma qoondeyn."; return; }
  container.className = ""; container.replaceChildren();
  for (const student of data) {
    const row = makeElement("article", "portal-item");
    row.append(makeElement("div", "", student.full_name), makeElement("span", "portal-status", student.status));
    container.append(row);
  }
}
async function loadMaterials() {
  const container = document.querySelector("#teacher-materials");
  const { data, error } = await supabase.from("academy_learning_materials").select("id,title,description,resource_url,status,created_at").eq("created_by", session.user.id).order("created_at", { ascending: false });
  if (error) { container.textContent = "Agabka wali lama dejin."; return; }
  if (!data.length) { container.textContent = "Weli ma jiraan agab aad diyaarisay."; return; }
  container.className = ""; container.replaceChildren();
  for (const material of data) {
    const row = makeElement("article", "portal-item");
    const copy = makeElement("div"); copy.append(makeElement("h3", "", material.title), makeElement("p", "", material.description || material.resource_url));
    row.append(copy, makeElement("span", "portal-status", material.status === "pending" ? "Sugaya ansixin" : material.status === "published" ? "La daabacay" : material.status));
    if (material.status === "draft") {
      const button = makeElement("button", "button button-outline", "U dir ansixin"); button.type = "button";
      button.addEventListener("click", async () => {
        const { error: updateError } = await supabase.from("academy_learning_materials").update({ status: "pending" }).eq("id", material.id);
        if (updateError) { setText(document.querySelector("#material-feedback"), "Agabka lama diri karin. Mar kale isku day."); return; }
        await loadMaterials();
      });
      row.append(button);
    }
    container.append(row);
  }
}
document.querySelector("#material-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget; const feedback = document.querySelector("#material-feedback");
  const button = form.querySelector("button"); const values = new FormData(form);
  const url = String(values.get("resource_url") || "").trim();
  if (!/^https?:\/\//i.test(url)) { feedback.textContent = "Xiriirku waa inuu ku bilaabmaa https:// ama http://."; return; }
  button.disabled = true;
  const { error } = await supabase.from("academy_learning_materials").insert({
    group_id: values.get("group_id"), title: String(values.get("title")).trim(),
    description: String(values.get("description") || "").trim(), resource_url: url,
    status: "draft", created_by: session.user.id
  });
  button.disabled = false;
  if (error) { feedback.textContent = "Agabka lama kaydin. Hubi kooxda aad maamusho iyo dejinta kaydka."; return; }
  form.reset(); feedback.textContent = "Agabka qabyo ahaan ayaa loo kaydiyey. Waxaad u diri kartaa ansixin marka uu diyaar yahay.";
  await loadMaterials();
});
})();


