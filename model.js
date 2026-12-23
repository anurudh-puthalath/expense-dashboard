// Turns the Sheet's raw values into what the dashboard shows. No network, no page: easy to test.
import { NOT_SPEND } from './config.js';

const pad = n => String(n).padStart(2, '0');
export const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export const daysIn = (y, m) => new Date(y, m, 0).getDate(); // m is 1 to 12
export const todayIso = (d = new Date()) => iso(d.getFullYear(), d.getMonth() + 1, d.getDate());

// Sheets sends dates as days since 30 Dec 1899.
export function serialToIso(v) {
  if (typeof v !== 'number' || !isFinite(v) || v <= 0) return '';
  const d = new Date(Math.floor(v + 1e-6) * 864e5 - 25569 * 864e5);
  return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}
const num = v => typeof v === 'number' && isFinite(v) ? v : null;
const text = v => v === undefined || v === null ? '' : String(v).trim();

// Next time a bill falls due, on or after today. A one-time bill in the past returns ''.
export function nextDue(due, repeats, today) {
  if (!due || due >= today) return due;
  if (/^once/i.test(repeats)) return '';
  const day = +due.slice(8), step = /^year/i.test(repeats) ? 12 : 1;
  let y = +due.slice(0, 4), m = +due.slice(5, 7), out = due;
  while (out < today) {
    m += step; if (m > 12) { m -= 12; y++; }
    out = iso(y, m, Math.min(day, daysIn(y, m)));
  }
  return out;
}

// The tracker writes its fixed bills on the Summary tab: "Fixed bills not counted: Rent, X, Y. Rows with..."
export function fixedFrom(line) {
  const m = /not counted:\s*(.+?)\.(\s|$)/i.exec(text(line));
  return m ? m[1].split(',').map(s => s.trim()).filter(Boolean) : null;
}

export const counts = r => !r.fixed && !r.bucket;

/** raw: { main: Transactions A:K rows, extra: Transactions S:X rows, limit, fixed, limits, bills, goals } */
export function build(raw, today) {
  const rows = [], owed = new Map(), fixed = fixedFrom(raw.fixed);
  let unread = 0;
  (raw.main || []).forEach((a, i) => {
    const b = (raw.extra || [])[i] || [], amount = num(a[2]);
    if (!a.length || (amount === null && !text(a[2]) && !text(a[0]))) return;
    const date = serialToIso(a[0]);
    if (!date || amount === null) { unread++; return; }
    const split = Math.max(1, num(b[0]) || 1), theirs = a[9] === true, repaid = a[10] === true;
    const share = num(b[1]) ?? (theirs ? 0 : amount / split);
    const due = num(b[2]) ?? (repaid ? 0 : amount - share);
    const category = text(a[4]) || 'Uncategorised';
    const r = {
      id: 'r' + i, date, month: date.slice(0, 7), day: +date.slice(8), amount, share, owed: due, split,
      merchant: text(a[3]).replace(/\s*\([^()]*@[^()]*\)$/, '') || 'Unknown', category,
      account: text(a[6]) || text(a[5]), item: text(b[3]), bucket: text(b[4]), fixed: !!fixed && fixed.includes(category),
    };
    if (due >= 0.5) {
      const names = text(b[5]).split(',').map(s => s.trim()).filter(Boolean);
      (names.length ? names : ['']).forEach((n, _, all) => {
        const key = n.toLowerCase();
        if (!owed.has(key)) owed.set(key, { who: n, items: [] });
        owed.get(key).items.push({ what: r.item || r.merchant, date, amount: due / all.length });
      });
    }
    if (!NOT_SPEND.includes(category)) rows.push(r);
  });
  const total = f => f.items.reduce((t, x) => t + x.amount, 0);
  const friends = [...owed.values()].map(f => ({ ...f, total: total(f), items: f.items.sort((x, y) => y.date < x.date ? -1 : 1) }))
    .sort((x, y) => (x.who === '') - (y.who === '') || y.total - x.total);

  const caps = {};
  (raw.limits || []).forEach(([c, v]) => { if (text(c) && num(v) !== null) caps[text(c)] = v; });

  let undated = 0;
  const bills = [];
  (raw.bills || []).forEach(([name, amount, due, repeats]) => {
    if (!text(name) || num(amount) === null) return;
    const d = serialToIso(due);
    if (!d) { undated++; return; }
    const next = nextDue(d, text(repeats) || 'Monthly', today);
    if (next) bills.push({ name: text(name), amount, date: next });
  });
  bills.sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);

  const goals = (raw.goals || []).filter(g => text(g[0]) && num(g[1]) > 0)
    .map(g => ({ name: text(g[0]), want: g[1], have: num(g[2]), by: serialToIso(g[3]) }));

  return { today, limit: num(raw.limit) || 0, rows, friends, caps, bills, undated, goals, unread, noFixed: !fixed };
}
