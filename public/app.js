let meatOptions = [];

const form = document.getElementById("inschrijf-form");
const feedback = document.getElementById("feedback");
const personenContainer = document.getElementById("personen-container");
const volwassenenInput = document.getElementById("volwassenen");
const kinderenInput = document.getElementById("kinderen");
const submitBtn = document.getElementById("submit-btn");
const successModal = document.getElementById("success-modal");
const successModalMessage = document.getElementById("success-modal-message");
const successModalOrder = document.getElementById("success-modal-order");
const successModalPayment = document.getElementById("success-modal-payment");
const successModalClose = document.getElementById("success-modal-close");

function showFeedback(text, type) {
  feedback.textContent = text;
  feedback.className = `message ${type}`;
  feedback.classList.remove("hidden");
  feedback.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideFeedback() {
  feedback.classList.add("hidden");
}

function formatEuro(amount) {
  return new Intl.NumberFormat("nl-BE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function personTypeLabel(type) {
  return type === "volwassene" ? "Volwassene" : "Kind (-12 j)";
}

function renderOrderSummary(bestelling) {
  if (!bestelling) {
    successModalOrder.classList.add("hidden");
    successModalPayment.classList.add("hidden");
    successModalOrder.innerHTML = "";
    successModalPayment.innerHTML = "";
    return;
  }

  const regelsHtml = bestelling.regels
    .map((regel) => {
      const dieet =
        regel.dieet === "vegetarisch"
          ? "Vegetarisch"
          : `Vlees: ${(regel.vleesKeuzes || []).map(escapeHtml).join(", ")}`;
      return `
        <li class="success-modal__order-item">
          <span class="success-modal__order-label">
            Persoon ${regel.persoon} — ${escapeHtml(personTypeLabel(regel.type))} — ${dieet}
          </span>
          <span class="success-modal__order-price">${formatEuro(regel.bedrag)}</span>
        </li>
      `;
    })
    .join("");

  successModalOrder.innerHTML = `
    <h3 class="success-modal__order-title">Overzicht bestelling</h3>
    <p class="success-modal__order-family"><strong>${escapeHtml(bestelling.gezin)}</strong></p>
    <ul class="success-modal__order-list">${regelsHtml}</ul>
    <p class="success-modal__order-total">
      <span>Totaal te betalen</span>
      <strong>${formatEuro(bestelling.totaal)}</strong>
    </p>
  `;

  successModalPayment.innerHTML = `
    <p class="success-modal__payment-intro">Gelieve het bedrag over te schrijven op</p>
    <p class="success-modal__iban">${escapeHtml(bestelling.bankrekening)}</p>
    <p class="success-modal__reference">
      Mededeling: <strong>${escapeHtml(bestelling.mededeling)}</strong>
    </p>
  `;

  successModalOrder.classList.remove("hidden");
  successModalPayment.classList.remove("hidden");
}

function showSuccessModal(message, bestelling) {
  successModalMessage.textContent =
    message || "Bedankt! Je inschrijving is ontvangen.";
  renderOrderSummary(bestelling);
  successModal.classList.remove("hidden");
  successModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  successModalClose.focus();
}

function hideSuccessModal() {
  successModal.classList.add("hidden");
  successModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  renderOrderSummary(null);
}

successModalClose.addEventListener("click", hideSuccessModal);
successModal.querySelectorAll("[data-close-modal]").forEach((el) => {
  el.addEventListener("click", hideSuccessModal);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !successModal.classList.contains("hidden")) {
    hideSuccessModal();
  }
});

function getCounts() {
  const volwassenen = Math.max(0, parseInt(volwassenenInput.value, 10) || 0);
  const kinderen = Math.max(0, parseInt(kinderenInput.value, 10) || 0);
  return { volwassenen, kinderen, totaal: volwassenen + kinderen };
}

function buildPersonTypes(volwassenen, kinderen) {
  const types = [];
  for (let i = 0; i < volwassenen; i++) types.push("volwassene");
  for (let i = 0; i < kinderen; i++) types.push("kind");
  return types;
}

function requiredMeatCount(type) {
  return type === "volwassene" ? 3 : 2;
}

function meatSelectOptions(selectedValue) {
  const opts = ['<option value="">— kies —</option>'];
  for (const option of meatOptions) {
    const sel = option === selectedValue ? " selected" : "";
    opts.push(`<option value="${escapeAttr(option)}"${sel}>${escapeHtml(option)}</option>`);
  }
  return opts.join("");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;");
}

function createMeatSlots(personIndex, type, selected = []) {
  const required = requiredMeatCount(type);
  const wrap = document.createElement("div");
  wrap.className = "meat-slots";

  for (let slot = 0; slot < required; slot++) {
    const field = document.createElement("div");
    field.className = "field";
    field.innerHTML = `
      <label>Stuk ${slot + 1}</label>
      <select class="meat-slot" data-slot="${slot}" aria-label="Vleesstuk ${slot + 1} persoon ${personIndex + 1}">
        ${meatSelectOptions(selected[slot] || "")}
      </select>
    `;
    wrap.appendChild(field);
  }

  return wrap;
}

function updateMeatCounter(card) {
  const counter = card.querySelector(".meat-counter");
  if (!counter) return;
  const required = card.querySelectorAll(".meat-slot").length;
  const filled = [...card.querySelectorAll(".meat-slot")].filter((s) => s.value).length;
  counter.textContent = `Gekozen: ${filled} / ${required}`;
  counter.classList.toggle("complete", filled === required);
  counter.classList.toggle("over", false);
}

function readPersonCard(card, defaultType) {
  const typeSelect = card.querySelector(".person-type");
  const type = typeSelect ? typeSelect.value : defaultType;
  const dieet = card.querySelector('input[name^="dieet-"]:checked')?.value;
  const vleesKeuzes = [];
  if (dieet === "vlees") {
    card.querySelectorAll(".meat-slot").forEach((el) => {
      if (el.value) vleesKeuzes.push(el.value);
    });
  }
  return { type, dieet, vleesKeuzes };
}

function renderPersonen() {
  const { volwassenen, kinderen, totaal } = getCounts();
  if (totaal < 1 || totaal > 30) {
    personenContainer.innerHTML =
      '<p class="hint">Stel minstens 1 volwassene of kind (-12 j) in (max. 30 totaal).</p>';
    submitBtn.disabled = true;
    return;
  }
  submitBtn.disabled = false;

  const types = buildPersonTypes(volwassenen, kinderen);
  const existing = [];
  personenContainer.querySelectorAll(".person-card").forEach((card, i) => {
    existing.push(readPersonCard(card, types[i]));
  });

  personenContainer.innerHTML = "";

  types.forEach((defaultType, index) => {
    const prev = existing[index] || {
      type: defaultType,
      dieet: "vlees",
      vleesKeuzes: [],
    };
    const required = requiredMeatCount(prev.type || defaultType);

    const card = document.createElement("div");
    card.className = "person-card";
    card.dataset.person = String(index);

    const title = document.createElement("h3");
    title.textContent = `Persoon ${index + 1}`;
    card.appendChild(title);

    const typeField = document.createElement("div");
    typeField.className = "field";
    typeField.innerHTML = `
      <label>Type</label>
      <select class="person-type" aria-label="Type persoon ${index + 1}">
        <option value="volwassene" ${prev.type === "volwassene" ? "selected" : ""}>Volwassene</option>
        <option value="kind" ${prev.type === "kind" ? "selected" : ""}>Kind (-12 j)</option>
      </select>
    `;
    card.appendChild(typeField);

    const dieetField = document.createElement("div");
    dieetField.className = "field";
    dieetField.innerHTML = `
      <span class="field-label">Maaltijd</span>
      <div class="radio-group" role="radiogroup" aria-label="Maaltijd persoon ${index + 1}">
        <label class="radio-option">
          <input type="radio" name="dieet-${index}" value="vlees" ${prev.dieet !== "vegetarisch" ? "checked" : ""} />
          Vlees
        </label>
        <label class="radio-option">
          <input type="radio" name="dieet-${index}" value="vegetarisch" ${prev.dieet === "vegetarisch" ? "checked" : ""} />
          Vegetarisch
        </label>
      </div>
    `;
    card.appendChild(dieetField);

    const meatBlock = document.createElement("div");
    meatBlock.className = "meat-block";
    meatBlock.innerHTML = `<label>Vleeskeuzes (${required} stuks)</label>`;
    meatBlock.appendChild(
      createMeatSlots(index, prev.type || defaultType, prev.vleesKeuzes)
    );
    const counter = document.createElement("div");
    counter.className = "meat-counter";
    meatBlock.appendChild(counter);
    card.appendChild(meatBlock);

    const rebuildMeatSlots = (type, keep = []) => {
      const old = [...card.querySelectorAll(".meat-slot")].map((s) => s.value).filter(Boolean);
      const picks = keep.length ? keep : old;
      const slots = meatBlock.querySelector(".meat-slots");
      if (slots) slots.remove();
      const label = meatBlock.querySelector("label");
      const req = requiredMeatCount(type);
      label.textContent = `Vleeskeuzes (${req} stuks)`;
      meatBlock.insertBefore(createMeatSlots(index, type, picks), counter);
      meatBlock.querySelectorAll(".meat-slot").forEach((sel) => {
        sel.addEventListener("change", () => updateMeatCounter(card));
      });
      updateMeatCounter(card);
    };

    const syncVisibility = () => {
      const type = card.querySelector(".person-type").value;
      const dieet = card.querySelector(`input[name="dieet-${index}"]:checked`).value;
      const req = requiredMeatCount(type);
      const currentSlots = card.querySelectorAll(".meat-slot").length;
      if (dieet === "vlees" && currentSlots !== req) {
        rebuildMeatSlots(type);
      } else {
        meatBlock.querySelector("label").textContent = `Vleeskeuzes (${req} stuks)`;
      }
      if (dieet === "vegetarisch") {
        meatBlock.classList.add("hidden");
      } else {
        meatBlock.classList.remove("hidden");
        updateMeatCounter(card);
      }
    };

    card.querySelector(".person-type").addEventListener("change", () => {
      const type = card.querySelector(".person-type").value;
      const dieet = card.querySelector(`input[name="dieet-${index}"]:checked`).value;
      if (dieet === "vlees") rebuildMeatSlots(type);
      syncVisibility();
    });
    card.querySelectorAll(`input[name="dieet-${index}"]`).forEach((r) => {
      r.addEventListener("change", syncVisibility);
    });

    personenContainer.appendChild(card);
    syncVisibility();
  });
}

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function collectPayload() {
  const gezin = document.getElementById("gezin").value.trim();
  const { volwassenen, kinderen } = getCounts();
  const opmerkingen = document.getElementById("opmerkingen").value.trim();
  const types = buildPersonTypes(volwassenen, kinderen);
  const personen = [];

  personenContainer.querySelectorAll(".person-card").forEach((card, i) => {
    personen.push(readPersonCard(card, types[i]));
  });

  return { gezin, volwassenen, kinderen, personen, opmerkingen };
}

function clientValidate(payload) {
  if (!payload.gezin) return "Vul de naam van het gezin in.";
  const totaal = payload.volwassenen + payload.kinderen;
  if (totaal < 1 || totaal > 30) return "Ongeldig aantal personen.";
  if (payload.personen.length !== totaal) return "Vul alle personen in.";

  let volw = 0;
  let kind = 0;
  for (let i = 0; i < payload.personen.length; i++) {
    const p = payload.personen[i];
    if (p.type === "volwassene") volw++;
    else if (p.type === "kind") kind++;
    else return `Persoon ${i + 1}: kies volwassene of kind (-12 j).`;
    if (!p.dieet) return `Persoon ${i + 1}: kies vlees of vegetarisch.`;
    if (p.dieet === "vlees") {
      const req = p.type === "volwassene" ? 3 : 2;
      if (p.vleesKeuzes.length !== req) {
        return `Persoon ${i + 1}: kies precies ${req} vleesstukken.`;
      }
    }
  }
  if (volw !== payload.volwassenen || kind !== payload.kinderen) {
    return "Het aantal volwassenen/kinderen (-12 j) komt niet overeen met de personenlijst.";
  }
  return null;
}

volwassenenInput.addEventListener("input", renderPersonen);
kinderenInput.addEventListener("input", renderPersonen);

personenContainer.addEventListener("change", (e) => {
  const target = e.target;
  const isMeatSlot = target.matches(".meat-slot");
  const isPersonType = target.matches(".person-type");
  const isDieet = target.matches('input[name^="dieet-"]');

  if (!isMeatSlot && !isPersonType && !isDieet) return;

  if (isMeatSlot) {
    const card = target.closest(".person-card");
    if (card) updateMeatCounter(card);
    if (!target.value) return;
  }

  if (typeof window.confettiShotFromElement === "function") {
    window.confettiShotFromElement(target);
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideFeedback();
  const payload = collectPayload();
  const err = clientValidate(payload);
  if (err) {
    showFeedback(err, "error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Bezig met versturen…";

  try {
    const res = await fetch("/api/inschrijving", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      showFeedback(data.error || "Er ging iets mis.", "error");
      return;
    }
    hideFeedback();
    showSuccessModal(data.message, data.bestelling);
    form.reset();
    volwassenenInput.value = "2";
    kinderenInput.value = "0";
    renderPersonen();
  } catch {
    showFeedback("Geen verbinding met de server. Probeer later opnieuw.", "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Inschrijving versturen";
  }
});

async function init() {
  try {
    const res = await fetch("/api/config");
    const data = await res.json();
    meatOptions = data.meatOptions || [];
  } catch {
    meatOptions = [
      "Chipolata",
      "Kipbrochette",
      "Scampi brochette",
      "Spare ribs",
      "Spekfakkel",
      "Witte worst",
    ];
  }
  renderPersonen();
}

init();
