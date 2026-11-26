// All money is handled in integer cents to avoid floating-point errors.

// Split `total` cents across ids as evenly as possible (remainder cents go to first ids).
export function splitEqual(total, ids) {
  const base = Math.floor(total / ids.length);
  let rem = total - base * ids.length;
  return Object.fromEntries(ids.map((id) => [id, base + (rem-- > 0 ? 1 : 0)]));
}

// Net balance per member: positive = is owed money, negative = owes money.
export function computeBalances(trip) {
  const bal = Object.fromEntries(trip.members.map((m) => [m.id, 0]));
  for (const e of trip.expenses) {
    bal[e.paidBy] = (bal[e.paidBy] ?? 0) + e.amount;
    for (const [id, share] of Object.entries(e.shares)) bal[id] = (bal[id] ?? 0) - share;
  }
  return bal;
}

// Greedy settle-up: repeatedly match biggest debtor with biggest creditor.
export function computeSettlements(balances) {
  const creditors = [], debtors = [];
  for (const [id, v] of Object.entries(balances)) {
    if (v > 0) creditors.push({ id, v });
    else if (v < 0) debtors.push({ id, v: -v });
  }
  const out = [];
  while (creditors.length && debtors.length) {
    creditors.sort((a, b) => b.v - a.v);
    debtors.sort((a, b) => b.v - a.v);
    const c = creditors[0], d = debtors[0];
    const amt = Math.min(c.v, d.v);
    out.push({ from: d.id, to: c.id, amount: amt });
    c.v -= amt; d.v -= amt;
    if (c.v === 0) creditors.shift();
    if (d.v === 0) debtors.shift();
  }
  return out;
}
