import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { splitEqual, computeBalances, computeSettlements } from "./settle.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.join(__dirname, "data.json");
const PORT = process.env.PORT || 4000;

// ---- tiny JSON-file store (swap for Postgres/Mongo later) ----
let db = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, "utf8")) : { trips: [] };
const save = () => {
  fs.writeFileSync(DB_FILE + ".tmp", JSON.stringify(db, null, 2));
  fs.renameSync(DB_FILE + ".tmp", DB_FILE);
};

const app = express();
app.use(cors());
app.use(express.json());

const toCents = (n) => Math.round(Number(n) * 100);
const findTrip = (req, res) => {
  const t = db.trips.find((t) => t.id === req.params.id);
  if (!t) res.status(404).json({ error: "Trip not found" });
  return t;
};
const view = (t) => {
  const balances = computeBalances(t);
  return { ...t, balances, settlements: computeSettlements(balances),
    total: t.expenses.reduce((s, e) => s + e.amount, 0) };
};

// ---- Trips ----
app.get("/api/trips", (_req, res) =>
  res.json(db.trips.map((t) => ({ id: t.id, name: t.name, currency: t.currency,
    members: t.members.length, total: t.expenses.reduce((s, e) => s + e.amount, 0) }))));

app.post("/api/trips", (req, res) => {
  const { name, currency = "INR", members = [] } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: "Trip name is required" });
  const trip = { id: randomUUID(), name: name.trim(), currency,
    members: members.filter((m) => m.trim()).map((m) => ({ id: randomUUID(), name: m.trim() })),
    expenses: [], createdAt: new Date().toISOString() };
  db.trips.push(trip); save();
  res.status(201).json(view(trip));
});

app.get("/api/trips/:id", (req, res) => { const t = findTrip(req, res); if (t) res.json(view(t)); });

app.delete("/api/trips/:id", (req, res) => {
  db.trips = db.trips.filter((t) => t.id !== req.params.id); save(); res.status(204).end();
});

// ---- Members ----
app.post("/api/trips/:id/members", (req, res) => {
  const t = findTrip(req, res); if (!t) return;
  const name = req.body.name?.trim();
  if (!name) return res.status(400).json({ error: "Member name is required" });
  if (t.members.some((m) => m.name.toLowerCase() === name.toLowerCase()))
    return res.status(409).json({ error: "That member already exists" });
  t.members.push({ id: randomUUID(), name }); save(); res.status(201).json(view(t));
});

app.delete("/api/trips/:id/members/:mid", (req, res) => {
  const t = findTrip(req, res); if (!t) return;
  const used = t.expenses.some((e) => e.paidBy === req.params.mid || req.params.mid in e.shares);
  if (used) return res.status(409).json({ error: "Member is part of expenses and can't be removed" });
  t.members = t.members.filter((m) => m.id !== req.params.mid); save(); res.json(view(t));
});

// ---- Expenses ----
app.post("/api/trips/:id/expenses", (req, res) => {
  const t = findTrip(req, res); if (!t) return;
  const { description, amount, category = "Other", paidBy, splitAmong = [],
    splitType = "equal", shares: custom = {}, date } = req.body;
  const total = toCents(amount);
  const ids = new Set(t.members.map((m) => m.id));

  if (!description?.trim()) return res.status(400).json({ error: "Add a description" });
  if (!(total > 0)) return res.status(400).json({ error: "Amount must be greater than zero" });
  if (!ids.has(paidBy)) return res.status(400).json({ error: "Choose who paid" });

  let shares;
  if (splitType === "custom") {
    shares = Object.fromEntries(Object.entries(custom)
      .map(([id, v]) => [id, toCents(v)]).filter(([id, v]) => ids.has(id) && v > 0));
    const sum = Object.values(shares).reduce((a, b) => a + b, 0);
    if (sum !== total)
      return res.status(400).json({ error: `Shares add up to ${sum / 100}, but the total is ${total / 100}` });
  } else {
    const who = splitAmong.filter((id) => ids.has(id));
    if (!who.length) return res.status(400).json({ error: "Choose who shares this expense" });
    shares = splitEqual(total, who);
  }

  t.expenses.unshift({ id: randomUUID(), description: description.trim(), amount: total, category,
    paidBy, shares, date: date || new Date().toISOString().slice(0, 10) });
  save(); res.status(201).json(view(t));
});

app.delete("/api/trips/:id/expenses/:eid", (req, res) => {
  const t = findTrip(req, res); if (!t) return;
  t.expenses = t.expenses.filter((e) => e.id !== req.params.eid); save(); res.json(view(t));
});

app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
