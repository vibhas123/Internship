async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

export const api = {
  listTrips: () => request("/trips"),
  createTrip: (body) => request("/trips", { method: "POST", body }),
  getTrip: (id) => request(`/trips/${id}`),
  deleteTrip: (id) => request(`/trips/${id}`, { method: "DELETE" }),
  addMember: (id, name) => request(`/trips/${id}/members`, { method: "POST", body: { name } }),
  addExpense: (id, body) => request(`/trips/${id}/expenses`, { method: "POST", body }),
  deleteExpense: (id, eid) => request(`/trips/${id}/expenses/${eid}`, { method: "DELETE" }),
};

export const money = (cents, currency = "INR") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(cents / 100);
