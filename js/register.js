import { isSupabaseConfigured, supabase } from "./supabase.js";

const form = document.querySelector("#registrationForm");
const feedback = document.querySelector("#form-feedback");

if (!form) {
  throw new Error("Form-ka registrationForm lagama helin HTML-ka.");
}

const submitButton = form.querySelector('button[type="submit"]');
const submitLabel = submitButton.querySelector(".button-label");
const loadingLabel = submitButton.querySelector(".button-loading");

const referenceKey = "manhal.registration.reference";
let reference = localStorage.getItem(referenceKey);

if (!reference) {
  const token = crypto.randomUUID
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)))
        .map(value => value.toString(16).padStart(2, "0"))
        .join("");

  reference = "MA-" + token.replaceAll("-", "").toUpperCase();
  localStorage.setItem(referenceKey, reference);
}

const submittedKey = "manhal.registration.submitted." + reference;
let submitted = localStorage.getItem(submittedKey) === "true";

function setFeedback(message, state) {
  feedback.textContent = message;
  feedback.className = "form-feedback " + state;
}

function showSuccess(message) {
  feedback.textContent = message;
  feedback.className = "form-feedback success";
}

function lockSubmittedForm() {
  form.querySelectorAll("input, select, textarea").forEach(field => {
    field.disabled = true;
  });
  submitButton.disabled = true;
}

function showSubmittedState() {
  lockSubmittedForm();
  submitLabel.textContent = "Waa la diray";
  submitLabel.hidden = false;
  loadingLabel.hidden = true;
}

function setError(name, message) {
  const errorNode = document.querySelector(
    '[data-error="' + name + '"]'
  );

  if (errorNode) errorNode.textContent = message;

  const control = form.elements.namedItem(name);

  if (control && control.setAttribute) {
    control.setAttribute("aria-invalid", message ? "true" : "false");
  }
}

function validate() {
  let firstInvalid = null;

  const fullName = form.elements.full_name.value.trim();
  const localPhone = form.elements.phone_local.value
    .replace(/\D/g, "")
    .replace(/^0+/, "");

  const phone = form.elements.dial_code.value + localPhone;
  const department = form.elements.education_department.value;
  const email = form.elements.email.value.trim();
  const accepted = form.elements.accept_rules.checked;

  const errors = {
    full_name: fullName.length >= 3
      ? ""
      : "Fadlan geli magacaaga oo buuxa.",

    phone: /^\+[1-9]\d{6,14}$/.test(phone)
      ? ""
      : "Fadlan hubi lambarka telefoonka.",

    education_department: department
      ? ""
      : "Fadlan dooro qaybta waxbarashada.",

    accept_rules: accepted
      ? ""
      : "Fadlan aqbal xeerarka.",

    email: email && !form.elements.email.validity.valid
      ? "Fadlan geli email sax ah ama ka tag meel bannaan."
      : ""
  };

  Object.entries(errors).forEach(([name, message]) => {
    setError(name, message);

    if (message && !firstInvalid) {
      firstInvalid = name === "phone"
        ? form.elements.phone_local
        : form.elements[name];
    }
  });

  return {
    valid: !firstInvalid,
    firstInvalid,

    values: {
      full_name: fullName,
      email: email || null,
      Phone: phone,
      gender: form.elements.gender.value || null,
      country: form.elements.country.value.trim() || null,
      city: form.elements.city.value.trim() || null,
      department,
      education_level: form.elements.education_level.value || null,
      reference,
      rules_accepted: accepted,
      honeypot: form.elements.honeypot.value || ""
    }
  };
}

if (submitted) {
  showSubmittedState();
  showSuccess("Codsigaaga hore ayaa loo diray. Tixraac: " + reference);
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  feedback.textContent = "";
  feedback.className = "form-feedback";

  if (submitted) {
    showSuccess("Codsigaaga hore ayaa loo diray.");
    return;
  }

  const result = validate();

  if (!result.valid) {
    result.firstInvalid.focus();
    return;
  }

  if (!isSupabaseConfigured || !supabase) {
    setFeedback("Xiriirka Supabase lama habayn.", "error");
    return;
  }

  submitButton.disabled = true;
  submitLabel.hidden = true;
  loadingLabel.hidden = false;

  try {
    const { error } = await supabase
      .from("student_registrations")
      .insert(result.values);

    if (error) throw error;

    submitted = true;
    localStorage.setItem(submittedKey, "true");

    showSubmittedState();

    showSuccess(
      "Waad ku mahadsan tahay! Codsigaaga si guul leh ayaa loo helay."
    );

  } catch (error) {
    console.error("Registration error:", error);

    let message = "Diristu ma guulaysan. Fadlan mar kale isku day.";
    if (error.code === "PGRST204") {
      message = "Tiir xogeed ayaa ka maqan Supabase. Maamulaha mashruuca ha xaqiijiyo migration-ka, kadibna ha cusboonaysiiyo schema cache-ka.";
    } else if (error.code === "PGRST205") {
      message = "Jadwalka codsiyada kama muuqdo Supabase. Maamulaha mashruuca ha ku dabaqo faylka supabase/migrations/20261125_portal_security.sql ee Supabase SQL Editor.";
    } else if (error.code === "23505") {
      message = "Codsigan waa la diiwaangeliyey hore. Cusbooneysii bogga haddii aad rabto codsi cusub.";
    } else if (error.code === "42501") {
      message = "Supabase ayaan oggolayn dirida. Hubi migration-ka iyo Row Level Security.";
    } else if (error.code === "23514") {
      message = "Xogta foomka meelaysan sax ahayn. Hubi lambarka, qaybta waxbarashada, iyo xeerarka.";
    } else if (error.code === "23502") {
      message = "Tiir hore oo Supabase ah ayaa weli khasab ka dhigaya xog aan foomku dirin. Maamulaha ha ku dabaqo migration-ka supabase/migrations/20261207_registration_legacy_columns.sql.";
    }

    if (message === "Diristu ma guulaysan. Fadlan mar kale isku day.") {
      const code = typeof error?.code === "string" ? error.code : "";
      const detail = typeof error?.message === "string" ? error.message : "";
      const diagnostic = [code, detail].filter(Boolean).join(": ");

      if (diagnostic) {
        message += " Sababta farsamo: " + diagnostic;
      }
    }

    setFeedback(message, "error");

    submitButton.disabled = false;
    submitLabel.hidden = false;
    loadingLabel.hidden = true;
  }
});