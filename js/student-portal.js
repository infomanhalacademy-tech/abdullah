import { supabase } from "./supabase.js";
import { bindSignOut, makeElement, requireRole, setText } from "./auth.js";

(async function init() {
const session = await requireRole(["student"]);
let application = null;
if (session) {
  bindSignOut();
  setText(document.querySelector("#user-email"), session.user.email);
  const { data, error } = await supabase.rpc("get_my_registration");
  application = data && data[0];
  const details = document.querySelector("#application-details");
  if (error) {
    details.textContent = "Xogta codsiga lama soo rari karin. La xiriir maamulka.";
  } else if (!application) {
    details.textContent = "Diiwaanka codsiga weli laguma xirin akoonkan. La xiriir maamulka si akoonka iyo codsiga loo waafajiyo.";
    setText(document.querySelector("#application-status"), "Lama xirin");
  } else {
    setText(document.querySelector("#application-status"), application.status);
    setText(document.querySelector("#student-department"), application.department === "Qur'aan" ? "Xifdiga Qur’aanka Kariimka" : "Culuumta Shareecada");
    details.replaceChildren();
    for (const [label, value] of [["Tixraaca", application.reference], ["Magaca", application.full_name], ["Taariikhda", new Intl.DateTimeFormat("so-SO", { dateStyle: "medium" }).format(new Date(application.created_at))]]) {
      details.append(makeElement("p", "", label + ": " + value));
    }
    populateContactForm(application);
    await loadLearningMaterials(application.id);
  }
}

function populateContactForm(record) {
  const form = document.querySelector("#contact-form");
  form.elements.phone.value = record.phone || "";
  form.elements.email.value = record.email || "";
  form.elements.country.value = record.country || "";
  form.elements.city.value = record.city || "";
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const feedback = document.querySelector("#contact-feedback");
    const values = new FormData(form);
    const phone = String(values.get("phone")).replace(/\s/g, "");
    if (!/^\+[1-9]\d{6,14}$/.test(phone)) { feedback.textContent = "Geli telefoon leh furaha waddanka, tusaale +252…"; return; }
    const button = form.querySelector("button"); button.disabled = true;
    const { error } = await supabase.rpc("update_my_student_contact", {
      p_phone: phone, p_email: String(values.get("email") || "").trim() || null,
      p_country: String(values.get("country") || "").trim() || null,
      p_city: String(values.get("city") || "").trim() || null
    });
    button.disabled = false;
    feedback.textContent = error ? "Xogta lama kaydin. Hubi telefoonka iyo email-ka." : "Xogta xiriirka waa la cusboonaysiiyey.";
    if (!error) {
      application.phone = phone; application.email = values.get("email"); application.country = values.get("country"); application.city = values.get("city");
    }
  });
}

async function loadLearningMaterials(registrationId) {
  const container = document.querySelector("#learning-materials");
  const membership = await supabase.from("academy_group_members").select("group_id").eq("registration_id", registrationId);
  if (membership.error) { container.textContent = "Agabka waxbarashadu wali lama dejin."; return; }
  const groupIds = (membership.data || []).map(item => item.group_id);
  if (!groupIds.length) { container.textContent = "Koox waxbarasho wali laguma qoondeyn akoonkan."; return; }
  const result = await supabase.from("academy_learning_materials").select("id,title,description,resource_url,created_at")
    .in("group_id", groupIds).eq("status", "published").order("created_at", { ascending: false });
  if (result.error) { container.textContent = "Agabka waxbarashadu wali lama dejin."; return; }
  if (!result.data.length) { container.textContent = "Weli ma jiraan agab la daabacay oo kooxahaaga loo qoondeeyey."; return; }
  container.className = ""; container.replaceChildren(...result.data.map(item => {
    const article = makeElement("article", "portal-item");
    const copy = makeElement("div"); copy.append(makeElement("h3", "", item.title), makeElement("p", "", item.description || "Agab waxbarasho"));
    const link = makeElement("a", "button button-outline", "Fur agabka ↗"); link.href = item.resource_url; link.target = "_blank"; link.rel = "noopener noreferrer";
    article.append(copy, link); return article;
  }));
}
})();

