/**
 * Placeholder people and events until the global search index (ENG-30) is wired.
 * Command palette still filters client-side the same way real hits will.
 */
export const SEED_CONTACTS = [
  { id: "seed-c-1", name: "Alex Rivera", detail: "Acme — PM" },
  { id: "seed-c-2", name: "Jordan Lee", detail: "Northwind — Design" },
  { id: "seed-c-3", name: "Sam Okonkwo", detail: "Self-employed" },
] as const;

export const SEED_INTERACTIONS = [
  { id: "seed-i-1", title: "Coffee with Alex (SOMA)", detail: "Mar 3 · Follow up deck" },
  { id: "seed-i-2", title: "Call — Jordan, quarterly sync", detail: "Feb 28 · 25 min" },
] as const;
