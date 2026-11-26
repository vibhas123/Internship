import { useEffect, useState, useCallback } from "react";
import { api, money } from "./api.js";

const CATEGORIES = ["Stay", "Food", "Transport", "Activities", "Shopping", "Other"];

export default function App() {
  const [trips, setTrips] = useState([]);
  const [trip, setTrip] = useState(null);
  const [tab, setTab] = useState("expenses");
  const [error, setError] = useState("");

  const loadTrips = useCallback(() => api.listTrips().then(setTrips).catch((e) => setError(e.message)), []);
  useEffect(() => { loadTrips(); }, [loadTrips]);

  const run = async (fn) => {
    try { setError(""); const t = await fn(); if (t) setTrip(t); loadTrips(); return true; }
    catch (e) { setError(e.message); return false; }
  };
  const open = (id) => run(() => api.getTrip(id));

  return (
    <div className="shell">
      <aside className="side">
        <h1>Split the Trip</h1>
        <NewTrip onCreate={(body) => run(() => api.createTrip(body))} />
        <ul className="trips">
          {trips.map((t) => (
            <li key={t.id}>
              <button className={trip?.id === t.id ? "on" : ""} onClick={() => open(t.id)}>
                <strong>{t.name}</strong>
                <span>{t.members} people · {money(t.total, t.currency)}</span>
              </button>
            </li>
          ))}
        </ul>
        {!trips.length && <p className="muted">No trips yet. Name one above to start tracking.</p>}
      </aside>

      <main className="main">
        {error && <p className="error" role="alert">{error}</p>}
        {!trip ? (
          <p className="muted empty">Select a trip, or create one to add your travel group and first expense.</p>
        ) : (
          <>
            <header className="head">
              <div>
                <h2>{trip.name}</h2>
                <p className="muted">{trip.members.map((m) => m.name).join(", ") || "No members yet"}</p>
              </div>
              <div className="total"><span>Trip total</span><strong>{money(trip.total, trip.currency)}</strong></div>
            </header>

            <nav className="tabs">
              {["expenses", "settle up", "summary"].map((t) => (
                <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>
              ))}
            </nav>

            {tab === "expenses" && (
              <>
                <AddMember onAdd={(n) => run(() => api.addMember(trip.id, n))} />
                <ExpenseForm trip={trip} onAdd={(b) => run(() => api.addExpense(trip.id, b))} />
                <ExpenseList trip={trip} onDelete={(eid) => run(() => api.deleteExpense(trip.id, eid))} />
              </>
            )}
            {tab === "settle up" && <Settle trip={trip} />}
            {tab === "summary" && <Summary trip={trip} />}

            <button className="link danger" onClick={async () => {
              if (confirm(`Delete "${trip.name}" and all its expenses?`)) {
                await api.deleteTrip(trip.id); setTrip(null); loadTrips();
              }
            }}>Delete this trip</button>
          </>
        )}
      </main>
    </div>
  );
}

function NewTrip({ onCreate }) {
  const [name, setName] = useState("");
  const [members, setMembers] = useState("");
  const [currency, setCurrency] = useState("INR");
  const submit = async (e) => {
    e.preventDefault();
    const ok = await onCreate({ name, currency, members: members.split(",") });
    if (ok) { setName(""); setMembers(""); }
  };
  return (
    <form className="card" onSubmit={submit}>
      <input placeholder="Trip name, e.g. Goa 2026" value={name} onChange={(e) => setName(e.target.value)} />
      <input placeholder="Names, separated by commas" value={members} onChange={(e) => setMembers(e.target.value)} />
      <div className="row">
        <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
          {["INR", "USD", "EUR", "GBP", "AED", "THB"].map((c) => <option key={c}>{c}</option>)}
        </select>
        <button className="primary">Create trip</button>
      </div>
    </form>
  );
}

function AddMember({ onAdd }) {
  const [name, setName] = useState("");
  return (
    <form className="inline" onSubmit={async (e) => { e.preventDefault(); if (await onAdd(name)) setName(""); }}>
      <input placeholder="Add a traveller" value={name} onChange={(e) => setName(e.target.value)} />
      <button>Add traveller</button>
    </form>
  );
}

function ExpenseForm({ trip, onAdd }) {
  const blank = { description: "", amount: "", category: "Food", paidBy: "", date: new Date().toISOString().slice(0, 10) };
  const [f, setF] = useState(blank);
  const [type, setType] = useState("equal");
  const [who, setWho] = useState({});
  const [custom, setCustom] = useState({});

  const ids = trip.members.map((m) => m.id);
  const checked = (id) => who[id] ?? true;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const ok = await onAdd({
      ...f, paidBy: f.paidBy || ids[0], splitType: type,
      splitAmong: ids.filter(checked), shares: custom,
    });
    if (ok) { setF({ ...blank, paidBy: f.paidBy }); setCustom({}); setWho({}); }
  };

  if (trip.members.length < 2)
    return <p className="muted">Add at least two travellers to start splitting expenses.</p>;

  return (
    <form className="card" onSubmit={submit}>
      <h3>New expense</h3>
      <div className="grid">
        <input placeholder="What was it for?" value={f.description} onChange={set("description")} />
        <input type="number" step="0.01" min="0" placeholder="Amount" value={f.amount} onChange={set("amount")} />
        <select value={f.category} onChange={set("category")}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <input type="date" value={f.date} onChange={set("date")} />
        <select value={f.paidBy || ids[0]} onChange={set("paidBy")}>
          {trip.members.map((m) => <option key={m.id} value={m.id}>Paid by {m.name}</option>)}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="equal">Split equally</option>
          <option value="custom">Split by amount</option>
        </select>
      </div>

      <div className="people">
        {trip.members.map((m) =>
          type === "equal" ? (
            <label key={m.id} className="chip">
              <input type="checkbox" checked={checked(m.id)} onChange={(e) => setWho({ ...who, [m.id]: e.target.checked })} />
              {m.name}
            </label>
          ) : (
            <label key={m.id} className="chip">
              {m.name}
              <input type="number" step="0.01" min="0" placeholder="0" value={custom[m.id] ?? ""}
                onChange={(e) => setCustom({ ...custom, [m.id]: e.target.value })} />
            </label>
          ))}
      </div>
      <button className="primary">Save expense</button>
    </form>
  );
}

function ExpenseList({ trip, onDelete }) {
  const name = (id) => trip.members.find((m) => m.id === id)?.name ?? "Unknown";
  if (!trip.expenses.length) return <p className="muted">No expenses yet. Save the first one above.</p>;
  return (
    <ul className="expenses">
      {trip.expenses.map((e) => (
        <li key={e.id}>
          <div>
            <strong>{e.description}</strong>
            <span className="muted">{e.category} · {e.date} · paid by {name(e.paidBy)} · split {Object.keys(e.shares).length} ways</span>
          </div>
          <div className="amt">{money(e.amount, trip.currency)}
            <button className="link danger" onClick={() => onDelete(e.id)} aria-label={`Delete ${e.description}`}>Delete</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Settle({ trip }) {
  const name = (id) => trip.members.find((m) => m.id === id)?.name;
  return (
    <>
      <h3>Who owes whom</h3>
      {trip.settlements.length ? (
        <ul className="expenses">
          {trip.settlements.map((s, i) => (
            <li key={i}><span><strong>{name(s.from)}</strong> pays <strong>{name(s.to)}</strong></span>
              <span className="amt owe">{money(s.amount, trip.currency)}</span></li>
          ))}
        </ul>
      ) : <p className="muted">Everyone is settled up.</p>}
      <h3>Balances</h3>
      <ul className="expenses">
        {trip.members.map((m) => {
          const b = trip.balances[m.id] ?? 0;
          return (
            <li key={m.id}><span>{m.name}</span>
              <span className={`amt ${b > 0 ? "get" : b < 0 ? "owe" : ""}`}>
                {b > 0 ? "gets back " : b < 0 ? "owes " : "even "}{b !== 0 && money(Math.abs(b), trip.currency)}
              </span></li>
          );
        })}
      </ul>
    </>
  );
}

function Summary({ trip }) {
  const byCat = {};
  trip.expenses.forEach((e) => (byCat[e.category] = (byCat[e.category] || 0) + e.amount));
  const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const paid = {};
  trip.expenses.forEach((e) => (paid[e.paidBy] = (paid[e.paidBy] || 0) + e.amount));
  return (
    <>
      <h3>Spending by category</h3>
      {rows.length ? rows.map(([c, v]) => (
        <div className="bar" key={c}>
          <span>{c}</span>
          <div><i style={{ width: `${(v / trip.total) * 100}%` }} /></div>
          <b>{money(v, trip.currency)}</b>
        </div>
      )) : <p className="muted">Nothing to summarise yet.</p>}
      <h3>Paid so far</h3>
      <ul className="expenses">
        {trip.members.map((m) => (
          <li key={m.id}><span>{m.name}</span><span className="amt">{money(paid[m.id] || 0, trip.currency)}</span></li>
        ))}
      </ul>
    </>
  );
}
