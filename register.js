// ======================================
// MANHAL ACADEMY - STUDENT REGISTRATION
// Supabase Connection
// ======================================

// Supabase credentials
const SUPABASE_URL = "GELI_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "GELI_SUPABASE_PUBLISHABLE_KEY";

// Initialize Supabase
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

// Registration form
const form = document.getElementById("registrationForm");

if (form) {
    form.addEventListener("submit", async function (e) {
        e.preventDefault();

        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Sending...";
        }

        try {
            const formData = new FormData(form);

            const student = {
                full_name: formData.get("fullname")?.trim(),
                Phone: formData.get("phone")?.trim(),
                email: formData.get("email")?.trim(),
                gender: formData.get("gender"),
                country: formData.get("country"),
                education_level: formData.get("education_level"),
                accept_rules: formData.get("accept_rules") === "on"
            };

            if (!student.full_name || !student.Phone ||
                !student.email || !student.gender) {
                throw new Error("Fadlan buuxi xogta muhiimka ah.");
            }

            if (!student.accept_rules) {
                throw new Error("Waa inaad aqbashaa xeerarka ardayda.");
            }

            const { data, error } = await supabaseClient
                .from("Students")
                .insert([student])
                .select();

            if (error) throw error;

            alert("Hambalyo! Diiwaangelintaadu si guul leh ayay u dhacday.");

            form.reset();

        } catch (error) {
            console.error("Registration error:", error);
            alert("Khalad ayaa dhacay: " + error.message);

        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Isdiiwaangeli";
            }
        }
    });
}