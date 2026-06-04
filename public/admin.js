const loginBtn = document.getElementById("login-btn");
const adminKeyInput = document.getElementById("admin-key");
const feedback = document.getElementById("admin-feedback");
const statsCard = document.getElementById("stats-card");
const tableCard = document.getElementById("table-card");
const statsEl = document.getElementById("stats");
const vleesLijst = document.getElementById("vlees-lijst");
const tbody = document.getElementById("tbody");

const STORAGE_KEY = "bbq-admin-key";

function showFeedback(text, type) {
  feedback.textContent = text;
  feedback.className = `message ${type}`;
  feedback.classList.remove("hidden");
}

function formatPersonen(personen) {
  return personen
    .map((p, i) => {
      const type = p.type === "volwassene" ? "volw." : "kind (-12 j)";
      if (p.dieet === "vegetarisch") {
        return `${i + 1}. ${type}: vegetarisch`;
      }
      return `${i + 1}. ${type}: ${(p.vleesKeuzes || []).join(", ")}`;
    })
    .join("<br>");
}

function formatVleesTelling(telling) {
  if (!telling || !Object.keys(telling).length) return "—";
  return Object.entries(telling)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");
}

async function loadAdmin() {
  const key = adminKeyInput.value.trim();
  if (!key) {
    showFeedback("Vul het admin-wachtwoord in.", "error");
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "Laden…";

  try {
    const headers = { "x-admin-key": key };
    const [sumRes, listRes] = await Promise.all([
      fetch("/api/admin/samenvatting", { headers }),
      fetch("/api/admin/inschrijvingen", { headers }),
    ]);

    const sum = await sumRes.json();
    const list = await listRes.json();

    if (!sumRes.ok || !listRes.ok) {
      showFeedback(sum.error || list.error || "Geen toegang.", "error");
      return;
    }

    sessionStorage.setItem(STORAGE_KEY, key);
    feedback.classList.add("hidden");

    statsCard.classList.remove("hidden");
    tableCard.classList.remove("hidden");

    statsEl.innerHTML = `
      <div class="stat"><strong>${sum.gezinnen}</strong> gezinnen</div>
      <div class="stat"><strong>${sum.personen}</strong> personen</div>
      <div class="stat"><strong>${sum.vegetarisch}</strong> vegetarisch</div>
    `;

    vleesLijst.innerHTML = "";
    for (const opt of sum.vleesOpties || []) {
      const count = sum.totaalVlees[opt] || 0;
      const li = document.createElement("li");
      li.textContent = `${opt}: ${count} stuks`;
      vleesLijst.appendChild(li);
    }

    tbody.innerHTML = "";
    for (const row of list.inschrijvingen) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${escapeHtml(row.gezin)}</strong><br><small>${escapeHtml(row.aangemaaktOp?.slice(0, 10) || "")}</small></td>
        <td>${row.volwassenen} volw.<br>${row.kinderen} kind (-12 j)</td>
        <td>${formatPersonen(row.personen)}</td>
        <td>${escapeHtml(row.opmerkingen || "—")}</td>
      `;
      tbody.appendChild(tr);
    }
  } catch {
    showFeedback("Kon gegevens niet laden.", "error");
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "Tonen";
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

loginBtn.addEventListener("click", loadAdmin);

const saved = sessionStorage.getItem(STORAGE_KEY);
if (saved) {
  adminKeyInput.value = saved;
  loadAdmin();
}
