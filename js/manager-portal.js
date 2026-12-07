import { supabase } from "./supabase.js";
import { bindSignOut, makeElement, requireRole, setText } from "./auth.js";

(async function init() {
const session = await requireRole(["manager", "admin"]);
if (session) {
  bindSignOut();
  setText(document.querySelector("#user-email"), session.user.email);
  document.querySelector("#refresh").addEventListener("click", loadRegistrations);
  await loadRegistrations();
}

async function loadRegistrations() {
  const tbody = document.querySelector("#registration-rows");
  tbody.replaceChildren(makeElement("tr"));
  const { data, error } = await supabase.from("student_registrations")
    .select("id,reference,full_name,Phone,department,status,created_at")
    .order("created_at", { ascending: false }).limit(100);
  if (error) {
    tbody.replaceChildren();
    const row = makeElement("tr"); row.append(makeElement("td", "", "Codsiyada lama soo rari karin. Hubi in migration-ka portalka la rakibay.")); tbody.append(row);
    setText(document.querySelector("#portal-notice"), "Xog lama helin.");
    return;
  }
  setText(document.querySelector("#total-count"), data.length);
  setText(document.querySelector("#new-count"), data.filter(item => item.status === "Cusub").length);
  setText(document.querySelector("#accepted-count"), data.filter(item => item.status === "La aqbalay").length);
  tbody.replaceChildren();
  if (!data.length) {
    const row = makeElement("tr"); row.append(makeElement("td", "", "Weli ma jiraan codsiyo.")); tbody.append(row); return;
  }
  for (const item of data) {
    const row = makeElement("tr");
    row.append(makeElement("td", "", item.reference), makeElement("td", "", item.full_name), makeElement("td", "", item.Phone),
      makeElement("td", "", item.department === "Qur'aan" ? "Xifdiga Qur’aanka Kariimka" : "Culuumta Shareecada"));
    const statusCell = makeElement("td");
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Xaaladda codsiga " + item.reference);
    for (const status of ["Cusub", "Dib loo eegayo", "La aqbalay", "La diiday"]) {
      const option = makeElement("option", "", status); option.value = status; option.selected = status === item.status; select.append(option);
    }
    select.addEventListener("change", async () => {
      const nextStatus = select.value;
      const reason = window.prompt("Geli sababta isbeddelka (ugu yaraan 5 xaraf):");
      if (!reason || reason.trim().length < 5) { select.value = item.status; return; }
      select.disabled = true;
      const { error: updateError } = await supabase.rpc("review_student_registration", {
        p_registration_id: item.id, p_status: nextStatus, p_reason: reason.trim()
      });
      select.disabled = false;
      if (updateError) { select.value = item.status; setText(document.querySelector("#portal-notice"), "Xaaladda lama beddeli karin. Hubi oggolaanshaha iyo sababta."); return; }
      setText(document.querySelector("#portal-notice"), "Xaaladda codsiga waa la cusboonaysiiyey.");
      await loadRegistrations();
    });
    statusCell.append(select); row.append(statusCell);
    row.append(makeElement("td", "", new Intl.DateTimeFormat("so-SO", { dateStyle: "medium" }).format(new Date(item.created_at))));
    tbody.append(row);
  }
}
})();

