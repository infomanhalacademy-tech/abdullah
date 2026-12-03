import { isSupabaseConfigured, supabase } from "./supabase.js";
const form = document.querySelector("#student-registration");
const feedback = document.querySelector("#form-feedback");
const submitButton = form.querySelector('button[type="submit"]');
const submitLabel = submitButton.querySelector(".button-label");
const loadingLabel = submitButton.querySelector(".button-loading");
const referenceKey = "manhal.registration.reference";
let reference = localStorage.getItem(referenceKey);
if (!reference) {
  const token = crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16))).map(value => value.toString(16).padStart(2, "0")).join("");
  reference = "MA-" + token.replaceAll("-", "").toUpperCase();
  localStorage.setItem(referenceKey, reference);
}
const submittedKey = "manhal.registration.submitted." + reference;
let submitted = localStorage.getItem(submittedKey) === "true";

function setFeedback(message, state) { feedback.textContent = message; feedback.className = "form-feedback " + state; feedback.focus(); }
function showSuccess(message) {
  feedback.replaceChildren(document.createTextNode(message + " "));
  feedback.className = "form-feedback success";
  const newButton = document.createElement("button");
  newButton.type = "button"; newButton.className = "retry-button"; newButton.textContent = "Bilow codsi cusub";
  newButton.addEventListener("click", () => {
    if (!window.confirm("Ma rabtaa inaad bilowdo codsi cusub?")) return;
    localStorage.removeItem(referenceKey);
    window.location.reload();
  });
  feedback.append(newButton); feedback.focus();
}
function lockSubmittedForm() { form.querySelectorAll("input,select").forEach(field => { field.disabled = true; }); submitButton.disabled = true; }
function setError(name, message) {
  const errorNode = document.querySelector('[data-error="' + name + '"]');
  if (errorNode) errorNode.textContent = message;
  const control = form.elements.namedItem(name);
  if (control && control.setAttribute) control.setAttribute("aria-invalid", message ? "true" : "false");
}
function validate() {
  let firstInvalid = null;
  const fullName = form.elements.full_name.value.trim();
  const localPhone = form.elements.phone_local.value.replace(/\D/g, "").replace(/^0+/, "");
  const phone = form.elements.dial_code.value + localPhone;
  const department = form.elements.education_department.value;
  const email = form.elements.email.value.trim();
  const accepted = form.elements.accept_rules.checked;
  const errors = {
    full_name: fullName.length >= 3 ? "" : "Fadlan geli magacaaga oo buuxa (ugu yaraan 3 xaraf).",
    phone: /^\+[1-9]\d{6,14}$/.test(phone) ? "" : "Fadlan hubi furaha waddanka iyo lambarka telefoonka.",
    education_department: department ? "" : "Fadlan dooro qaybta waxbarashada.",
    accept_rules: accepted ? "" : "Fadlan akhri oo aqbal xeerarka ka hor dirista.",
    email: email && !form.elements.email.validity.valid ? "Fadlan geli email sax ah ama ka tag meel bannaan." : ""
  };
  Object.entries(errors).forEach(([name, message]) => { setError(name, message); if (message && !firstInvalid) firstInvalid = form.elements[name]; });
  return { valid: !firstInvalid, firstInvalid, values: {
    fullname: fullName, phone, email: email || null, gender: form.elements.gender.value || null,
    country: form.elements.country.value.trim() || null, city: form.elements.city.value.trim() || null,
    department, education_level: form.elements.education_level.value || null, reference, rules_accepted: accepted, honeypot: form.elements.honeypot.value || ""
  }};
}
if (submitted) { lockSubmittedForm(); showSuccess("Codsiga tixraaciisu yahay " + reference + " hore ayaa loo helay."); }

form.addEventListener("submit", async event => {
  event.preventDefault(); feedback.textContent = ""; feedback.className = "form-feedback";
  if (submitted) { showSuccess("Codsiga tixraaciisu yahay " + reference + " hore ayaa loo helay."); return; }
  const result = validate();
  if (!result.valid) { result.firstInvalid.focus(); return; }
  if (!isSupabaseConfigured || !supabase) { setFeedback("Xiriirka Supabase lama habayn; isdiiwaangelintu hadda ma shaqayn karto. Xogta aad gelisay way sii jiraysaa.", "error"); return; }
  submitButton.disabled = true; submitLabel.hidden = true; loadingLabel.hidden = false;
  try {
    const { error } = await supabase.from("student_registrations").insert(result.values);
    if (error) {
      if (error.code === "23505") {
        submitted = true; localStorage.setItem(submittedKey, "true"); lockSubmittedForm();
        showSuccess("Tixraacan hore ayaa loo diiwaangeliyey. Codsigaaga waa la helay: " + reference + ".");
        return;
      }
      throw error;
    }
    submitted = true; localStorage.setItem(submittedKey, "true"); lockSubmittedForm();
    showSuccess("Waad ku mahadsan tahay. Codsigaaga waa la helay, xaaladdiisa bilowga ahna waa “Cusub”. Tixraaca codsigaaga: " + reference + ". Adeegga email-ka iyo lacag-bixinta wali lama habayn.");
  } catch (error) {
    console.error("Registration submission failed.", error);
    setFeedback("Diristu ma guulaysan. Xogtaadu way sii jiraysaa. Fadlan mar kale isku day; tixraacu isma beddelayo si codsi labaad aanu u samaysmin.", "error");
    submitButton.disabled = false; submitLabel.hidden = false; loadingLabel.hidden = true;
  }
});

