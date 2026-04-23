import type { Doc, Id } from "../_generated/dataModel";

const MIN_CANDIDATE_SCORE = 0.4;

function normalizeEmail(raw: string | undefined): string | null {
  if (raw == null) return null;
  const t = String(raw).trim().toLowerCase();
  if (!t) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return null;
  return t;
}

function normalizePhoneKey(raw: string | undefined): string | null {
  if (raw == null) return null;
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length < 7) return null;
  return digits;
}

function normalizeLinkedin(raw: string | undefined): string | null {
  if (raw == null) return null;
  let t = String(raw).trim().toLowerCase();
  if (!t) return null;
  t = t.replace(/\/$/, "");
  t = t.replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, "");
  t = t.replace(/\?.*$/, "");
  return t || null;
}

function normalizeTwitter(raw: string | undefined): string | null {
  if (raw == null) return null;
  const t = String(raw)
    .trim()
    .toLowerCase()
    .replace(/^@+/, "");
  if (!t) return null;
  return t;
}

function levenshtein(a: string, b: string): number {
  const s1 = a.length;
  const s2 = b.length;
  if (s1 === 0) return s2;
  if (s2 === 0) return s1;
  const m: number[] = new Array(s2 + 1);
  for (let j = 0; j <= s2; j++) m[j] = j;
  for (let i = 1; i <= s1; i++) {
    let prev = m[0]!;
    m[0] = i;
    for (let j = 1; j <= s2; j++) {
      const t = m[j]!;
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      m[j] = Math.min(t + 1, m[j - 1]! + 1, prev + c);
      prev = t;
    }
  }
  return m[s2]!;
}

/**
 * String similarity in [0,1] (1 = identical) using normalized Levenshtein.
 */
export function jaro(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length && !b.length) return 1;
  if (!a.length || !b.length) return 0;
  const d = levenshtein(a, b);
  return 1 - d / Math.max(a.length, b.length);
}

type ScoreParts = {
  total: number;
  email: number;
  phone: number;
  linkedin: number;
  twitter: number;
  importRef: number;
  name: number;
  sameCompany: number;
};

const pairKey = (x: Id<"contacts">, y: Id<"contacts">) => {
  const a = x < y ? x : y;
  const b = x < y ? y : x;
  return `${a}::${b}`;
};

export function scoreContactPair(
  a: Doc<"contacts">,
  b: Doc<"contacts">,
): { total: number; parts: ScoreParts; reasons: string[] } {
  const reasons: string[] = [];
  const parts: ScoreParts = {
    total: 0,
    email: 0,
    phone: 0,
    linkedin: 0,
    twitter: 0,
    importRef: 0,
    name: 0,
    sameCompany: 0,
  };

  const e1 = normalizeEmail(a.primaryEmail);
  const e2 = normalizeEmail(b.primaryEmail);
  if (e1 && e2 && e1 === e2) {
    parts.email = 0.5;
    reasons.push("Primary email");
  }

  const p1 = normalizePhoneKey(a.primaryPhone);
  const p2 = normalizePhoneKey(b.primaryPhone);
  if (p1 && p2 && p1 === p2) {
    parts.phone = 0.4;
    reasons.push("Phone");
  }

  const l1 = normalizeLinkedin(a.linkedinUrl);
  const l2 = normalizeLinkedin(b.linkedinUrl);
  if (l1 && l2 && l1 === l2) {
    parts.linkedin = 0.5;
    reasons.push("LinkedIn");
  }

  const t1 = normalizeTwitter(a.twitterHandle);
  const t2 = normalizeTwitter(b.twitterHandle);
  if (t1 && t2 && t1 === t2) {
    parts.twitter = 0.2;
    reasons.push("X / Twitter");
  }

  const r1 = a.source?.ref?.trim();
  const r2 = b.source?.ref?.trim();
  if (r1 && r2 && r1 === r2) {
    parts.importRef = 0.3;
    reasons.push("Source ID");
  }

  const n = jaro(
    a.displayName.toLowerCase().trim(),
    b.displayName.toLowerCase().trim(),
  );
  parts.name = n * 0.22;
  if (n > 0.9) {
    reasons.push("Very similar name");
  } else if (n > 0.8) {
    reasons.push("Similar name");
  }

  if (a.companyId && b.companyId && a.companyId === b.companyId) {
    parts.sameCompany = 0.1;
    reasons.push("Same company");
  }

  const strongSignal =
    parts.email > 0 || parts.phone > 0 || parts.linkedin > 0;
  if (!strongSignal) {
    // Avoid purely fuzzy matches unless name + one weak hint lines up
    if (n < 0.88) {
      parts.name = 0;
    }
  }

  let s =
    parts.email +
    parts.phone +
    parts.linkedin +
    parts.twitter +
    parts.importRef +
    parts.name +
    parts.sameCompany;

  if (s > 1) s = 1;

  parts.total = s;

  return { total: s, parts, reasons };
}

function shouldPair(a: Doc<"contacts">, b: Doc<"contacts">): boolean {
  const { total } = scoreContactPair(a, b);
  return total >= MIN_CANDIDATE_SCORE;
}

/**
 * Enumerate candidate (unordered) contact pairs in a workspace using O(n) bucketing
 * (email, phone, LinkedIn, import ref) plus a narrow same-company name check.
 */
export function enumerateCandidatePairs(
  rows: Doc<"contacts">[],
): Array<[Id<"contacts">, Id<"contacts">]> {
  const out = new Map<string, [Id<"contacts">, Id<"contacts">]>();

  const byEmail = new Map<string, Id<"contacts">[]>();
  const byPhone = new Map<string, Id<"contacts">[]>();
  const byLi = new Map<string, Id<"contacts">[]>();
  const byRef = new Map<string, Id<"contacts">[]>();
  const byCompany = new Map<Id<"companies">, Id<"contacts">[]>();

  for (const c of rows) {
    const e = normalizeEmail(c.primaryEmail);
    if (e) {
      byEmail.set(e, [...(byEmail.get(e) ?? []), c._id]);
    }
    const p = normalizePhoneKey(c.primaryPhone);
    if (p) {
      byPhone.set(p, [...(byPhone.get(p) ?? []), c._id]);
    }
    const l = normalizeLinkedin(c.linkedinUrl);
    if (l) {
      byLi.set(l, [...(byLi.get(l) ?? []), c._id]);
    }
    const r = c.source?.ref?.trim();
    if (r) {
      byRef.set(r, [...(byRef.get(r) ?? []), c._id]);
    }
    if (c.companyId) {
      const g = c.companyId;
      byCompany.set(g, [...(byCompany.get(g) ?? []), c._id]);
    }
  }

  const addAllPairs = (ids: Id<"contacts">[]) => {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const x = ids[i]!;
        const y = ids[j]!;
        const k = pairKey(x, y);
        if (!out.has(k)) out.set(k, [x, y]);
      }
    }
  };

  for (const g of byEmail.values()) {
    if (g.length > 1) addAllPairs(g);
  }
  for (const g of byPhone.values()) {
    if (g.length > 1) addAllPairs(g);
  }
  for (const g of byLi.values()) {
    if (g.length > 1) addAllPairs(g);
  }
  for (const g of byRef.values()) {
    if (g.length > 1) addAllPairs(g);
  }

  const rowMap = new Map<Id<"contacts">, Doc<"contacts">>(rows.map((c) => [c._id, c]));

  for (const g of byCompany.values()) {
    if (g.length < 2) continue;
    for (let i = 0; i < g.length; i++) {
      for (let j = i + 1; j < g.length; j++) {
        const a = rowMap.get(g[i]!);
        const b = rowMap.get(g[j]!);
        if (!a || !b) continue;
        const n = jaro(
          a.displayName.toLowerCase().trim(),
          b.displayName.toLowerCase().trim(),
        );
        if (n >= 0.88) {
          addAllPairs([g[i]!, g[j]!]);
        }
      }
    }
  }

  return [...out.values()];
}

export { MIN_CANDIDATE_SCORE, shouldPair, pairKey };
