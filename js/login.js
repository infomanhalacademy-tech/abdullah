import { isSupabaseConfigured, supabase } from "./supabase.js";

(async function init() {
  const signInForm = document.querySelector("#sign-in-form");
  const recoveryForm = document.querySelector("#recovery-form");
  const newPasswordForm = document.querySelector("#new-password-form");
  const feedback = document.querySelector("#login-feedback");
  const recoveryDetails = document.querySelector(".recovery");

  function message(text, state) {
    feedback.textContent = text;
    feedback.dataset.state = state || "";
  }

  function destinationFor(role) {
    return {
      student: "./portal/student.html",
      teacher: "./portal/teacher.html",
      manager: "./portal/manager.html",
      admin: "./portal/admin.html"
    }[role] || "";
  }

  async function continueToPortal(session) {
    const role = session?.user?.app_metadata?.role;
    const path = destinationFor(role);
    if (path) {
      window.location.replace(path);
      return true;
    }
    message(
      "Akoonka waa la aqoonsaday, laakiin weli door portal ah looma qoondeyn. La xiriir maamulaha Akadeemiyadda.",
      "error"
    );
    return false;
  }

  if (!isSupabaseConfigured || !supabase) {
    message("Xiriirka Supabase lama habayn. Fadlan la xiriir maamulaha Akadeemiyadda.", "error");
    signInForm.querySelector("button").disabled = true;
    recoveryForm.querySelector("button").disabled = true;
    return;
  }

  if (window.location.hash.includes("type=recovery")) {
    recoveryDetails.hidden = true;
    newPasswordForm.hidden = false;
    message("Geli furaha sirta ah ee cusub.", "");
  }

  const { data } = await supabase.auth.getSession();
  if (data.session) await continueToPortal(data.session);

  supabase.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      recoveryDetails.hidden = true;
      newPasswordForm.hidden = false;
      message("Geli furaha sirta ah ee cusub.", "");
    }
  });

  signInForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = signInForm.querySelector("button");
    button.disabled = true;
    message("Waa la xaqiijinayaa…", "");
    const values = new FormData(signInForm);
    const { data: result, error } = await supabase.auth.signInWithPassword({
      email: values.get("email"),
      password: values.get("password")
    });
    button.disabled = false;

    if (error) {
      message("Gelitaanku ma guulaysan. Hubi email-ka iyo furaha sirta ah.", "error");
      return;
    }
    await continueToPortal(result.session);
  });

  recoveryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = recoveryForm.querySelector("button");
    button.disabled = true;
    const values = new FormData(recoveryForm);
    const email = String(values.get("email") || "").trim();
    const loginUrl = new URL("login.html", window.location.href);
    loginUrl.search = "";
    loginUrl.hash = "";

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: loginUrl.toString()
      });

      if (error) {
        console.error("Password recovery request failed:", error);
        if (error.status === 429) {
          message(
            "Codsi dheer ayaa dhowaan la diray. Fadlan sug ka hor intaanad mar kale isku dayin.",
            "error"
          );
        } else if (error.status === 400) {
          message(
            "Codsiga dib-u-dejinta lama qaadan. Hubi URL-kan Supabase Authentication Settings ee Redirect URLs ama adeegga email-ka.",
            "error"
          );
        } else {
          message(
            "Codsiga dib-u-dejinta lama diri karin. Hubi email-ka iyo dejinta URL-ka dib-u-dejinta ee Supabase.",
            "error"
          );
        }
        return;
      }

      message(
        "Haddii email-kan akoon ku leeyahay, xiriirka soo celinta ayaa loo diri doonaa.",
        "success"
      );
    } catch (error) {
      console.error("Password recovery network error:", error);
      message(
        "Xiriirka Supabase lama gaari karin. Hubi internet-ka ama URL-ka mashruuca.",
        "error"
      );
    } finally {
      button.disabled = false;
    }
  });

  newPasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = newPasswordForm.querySelector("button");
    button.disabled = true;
    const values = new FormData(newPasswordForm);
    const { error } = await supabase.auth.updateUser({
      password: values.get("password")
    });
    button.disabled = false;

    message(
      error
        ? "Furaha sirta ah lama cusboonaysiin. Fadlan mar kale isku day."
        : "Furaha sirta ah waa la cusboonaysiiyey. Hadda waad geli kartaa.",
      error ? "error" : "success"
    );

    if (!error) {
      newPasswordForm.hidden = true;
      recoveryDetails.hidden = false;
    }
  });
})();
