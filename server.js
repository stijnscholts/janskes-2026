const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MEAT_OPTIONS = [
  "Chipolata",
  "Kipbrochette",
  "Scampi brochette",
  "Spare ribs",
  "Spekfakkel",
  "Witte worst",
];

const PRICES = {
  volwassene: 30,
  kind: 15,
};

const BANK_ACCOUNT = "BE92 7330 7416 5523";

const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "inschrijvingen.json");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_SECRET = process.env.ADMIN_SECRET || "";

app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public")));

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]", "utf8");
  }
}

function readInschrijvingen() {
  ensureDataFile();
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function writeInschrijvingen(list) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), "utf8");
}

function normalizeGezinName(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function validatePerson(person, index) {
  const label = `Persoon ${index + 1}`;
  if (!person || typeof person !== "object") {
    return `${label}: ongeldige gegevens`;
  }
  if (person.type !== "volwassene" && person.type !== "kind") {
    return `${label}: kies volwassene of kind (-12 j)`;
  }
  if (person.dieet !== "vlees" && person.dieet !== "vegetarisch") {
    return `${label}: kies vlees of vegetarisch`;
  }
  if (person.dieet === "vegetarisch") {
    return null;
  }
  const required = person.type === "volwassene" ? 3 : 2;
  const keuzes = Array.isArray(person.vleesKeuzes) ? person.vleesKeuzes : [];
  if (keuzes.length !== required) {
    return `${label}: kies precies ${required} vleesstukken`;
  }
  for (const k of keuzes) {
    if (!MEAT_OPTIONS.includes(k)) {
      return `${label}: ongeldige vleeskeuze "${k}"`;
    }
  }
  return null;
}

function validateInschrijving(body) {
  const gezin = String(body.gezin || "").trim();
  if (!gezin || gezin.length > 120) {
    return "Vul een geldige gezinsnaam in (max. 120 tekens).";
  }

  const volwassenen = Number(body.volwassenen);
  const kinderen = Number(body.kinderen);
  if (
    !Number.isInteger(volwassenen) ||
    !Number.isInteger(kinderen) ||
    volwassenen < 0 ||
    kinderen < 0 ||
    volwassenen > 20 ||
    kinderen > 20
  ) {
    return "Aantal volwassenen en kinderen (-12 j) moet tussen 0 en 20 liggen.";
  }
  const totaal = volwassenen + kinderen;
  if (totaal < 1 || totaal > 30) {
    return "Er moet minstens 1 persoon komen (max. 30 totaal).";
  }

  const personen = body.personen;
  if (!Array.isArray(personen) || personen.length !== totaal) {
    return `Vul gegevens in voor alle ${totaal} personen.`;
  }

  let countVolw = 0;
  let countKind = 0;
  for (let i = 0; i < personen.length; i++) {
    const err = validatePerson(personen[i], i);
    if (err) return err;
    if (personen[i].type === "volwassene") countVolw++;
    else countKind++;
  }
  if (countVolw !== volwassenen || countKind !== kinderen) {
    return "Het aantal volwassenen/kinderen (-12 j) komt niet overeen met de personenlijst.";
  }

  const opmerkingen = String(body.opmerkingen || "").trim();
  if (opmerkingen.length > 500) {
    return "Opmerkingen mogen maximaal 500 tekens zijn.";
  }

  return null;
}

function summarizeInschrijving(entry) {
  const vleesTelling = {};
  let vegetarisch = 0;
  for (const p of entry.personen) {
    if (p.dieet === "vegetarisch") {
      vegetarisch++;
      continue;
    }
    for (const k of p.vleesKeuzes || []) {
      vleesTelling[k] = (vleesTelling[k] || 0) + 1;
    }
  }
  return {
    id: entry.id,
    gezin: entry.gezin,
    volwassenen: entry.volwassenen,
    kinderen: entry.kinderen,
    totaalPersonen: entry.volwassenen + entry.kinderen,
    vegetarisch,
    vleesTelling,
    opmerkingen: entry.opmerkingen,
    aangemaaktOp: entry.aangemaaktOp,
    personen: entry.personen,
  };
}

function buildOrderSummary(body) {
  const gezin = String(body.gezin || "").trim();
  const lines = body.personen.map((p, i) => ({
    persoon: i + 1,
    type: p.type,
    dieet: p.dieet,
    vleesKeuzes: p.dieet === "vlees" ? [...p.vleesKeuzes] : [],
    bedrag: PRICES[p.type] ?? 0,
  }));
  const totaal = lines.reduce((sum, line) => sum + line.bedrag, 0);
  return {
    gezin,
    regels: lines,
    totaal,
    bankrekening: BANK_ACCOUNT,
    mededeling: `Janskesfeest - Gezin: ${gezin}`,
  };
}

app.get("/api/config", (_req, res) => {
  res.json({
    meatOptions: MEAT_OPTIONS,
    prices: PRICES,
    bankrekening: BANK_ACCOUNT,
  });
});

app.post("/api/inschrijving", (req, res) => {
  const error = validateInschrijving(req.body);
  if (error) {
    return res.status(400).json({ ok: false, error });
  }

  const gezin = String(req.body.gezin).trim();
  const normalized = normalizeGezinName(gezin);
  const list = readInschrijvingen();

  if (list.some((e) => normalizeGezinName(e.gezin) === normalized)) {
    return res.status(409).json({
      ok: false,
      error:
        "Dit gezin staat al ingeschreven. Neem contact op met de organisatie als je iets wilt wijzigen.",
    });
  }

  const entry = {
    id: crypto.randomUUID(),
    gezin,
    volwassenen: Number(req.body.volwassenen),
    kinderen: Number(req.body.kinderen),
    personen: req.body.personen.map((p) => ({
      type: p.type,
      dieet: p.dieet,
      vleesKeuzes: p.dieet === "vlees" ? [...p.vleesKeuzes] : [],
    })),
    opmerkingen: String(req.body.opmerkingen || "").trim(),
    aangemaaktOp: new Date().toISOString(),
  };

  list.push(entry);
  writeInschrijvingen(list);

  res.status(201).json({
    ok: true,
    message: "Bedankt! Je inschrijving is ontvangen.",
    id: entry.id,
    bestelling: buildOrderSummary(req.body),
  });
});

function requireAdmin(req, res, next) {
  if (!ADMIN_SECRET) {
    return res.status(503).json({
      ok: false,
      error: "Admin is niet geconfigureerd. Stel ADMIN_SECRET in op de server.",
    });
  }
  const key = req.headers["x-admin-key"] || req.query.key;
  if (key !== ADMIN_SECRET) {
    return res.status(401).json({ ok: false, error: "Geen toegang." });
  }
  next();
}

app.get("/api/admin/inschrijvingen", requireAdmin, (_req, res) => {
  const list = readInschrijvingen().map(summarizeInschrijving);
  list.sort((a, b) => a.gezin.localeCompare(b.gezin, "nl"));
  res.json({ ok: true, count: list.length, inschrijvingen: list });
});

app.delete("/api/admin/inschrijvingen/:id", requireAdmin, (req, res) => {
  const id = String(req.params.id || "").trim();
  if (!id) {
    return res.status(400).json({ ok: false, error: "Ongeldige inschrijving." });
  }

  const list = readInschrijvingen();
  const index = list.findIndex((entry) => entry.id === id);
  if (index === -1) {
    return res.status(404).json({ ok: false, error: "Inschrijving niet gevonden." });
  }

  const removed = list.splice(index, 1)[0];
  writeInschrijvingen(list);

  res.json({
    ok: true,
    message: `Inschrijving van "${removed.gezin}" verwijderd.`,
  });
});

app.get("/api/admin/samenvatting", requireAdmin, (_req, res) => {
  const list = readInschrijvingen();
  const totaalVlees = {};
  let gezinnen = list.length;
  let personen = 0;
  let vegetarisch = 0;

  for (const entry of list) {
    personen += entry.volwassenen + entry.kinderen;
    for (const p of entry.personen) {
      if (p.dieet === "vegetarisch") {
        vegetarisch++;
        continue;
      }
      for (const k of p.vleesKeuzes) {
        totaalVlees[k] = (totaalVlees[k] || 0) + 1;
      }
    }
  }

  res.json({
    ok: true,
    gezinnen,
    personen,
    vegetarisch,
    totaalVlees,
    vleesOpties: MEAT_OPTIONS,
  });
});

ensureDataFile();
app.listen(PORT, () => {
  console.log(`Barbecue-inschrijving draait op http://localhost:${PORT}`);
});
