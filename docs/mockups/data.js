// Shared sample data and helpers for the three mockups, so every figure agrees.
const TODAY = "2026-12-09";

const STAGES = [
  { key: "New", prob: 10, fill: "#06D6A0", text: "#037A5B", ink: "#073B4C" },
  { key: "Qualified", prob: 25, fill: "#FFC145", text: "#8A5A00", ink: "#073B4C" },
  { key: "Proposal", prob: 50, fill: "#F78C6B", text: "#B4502F", ink: "#073B4C" },
  { key: "Negotiation", prob: 75, fill: "#118AB2", text: "#0E7A9E", ink: "#FFFFFF" },
  { key: "Won", prob: 100, fill: "#073B4C", text: "#073B4C", ink: "#FFFFFF" },
  { key: "Lost", prob: 0, fill: "#9AAAB0", text: "#5B7681", ink: "#073B4C" },
];
const OPEN_STAGES = ["New", "Qualified", "Proposal", "Negotiation"];

const DEALS = [
  { name: "Fleet tracking rollout", org: "Atlas Freight", stage: "New", value: 42000, close: "2027-02-20" },
  { name: "POS rollout, 40 stores", org: "Orchid Retail", stage: "New", value: 64000, close: "2027-02-12" },
  { name: "Scheduling module", org: "Juniper Clinics", stage: "New", value: 18500, close: "2027-03-03" },
  { name: "ERP pilot", org: "Pinecrest Foods", stage: "New", value: 26000, close: "2027-01-30" },
  { name: "Patient portal", org: "Brightwell Health", stage: "Qualified", value: 55000, close: "2027-01-22" },
  { name: "Shop-floor system", org: "Copperline Steel", stage: "Qualified", value: 72500, close: "2027-02-06" },
  { name: "Loyalty program", org: "Northwind Retail", stage: "Qualified", value: 31000, close: "2026-12-02" },
  { name: "Warehouse system", org: "Harbor Logistics", stage: "Proposal", value: 96000, close: "2027-01-15" },
  { name: "Claims automation", org: "Meridian Insurance", stage: "Proposal", value: 48000, close: "2026-11-28" },
  { name: "200 extra seats", org: "Vantage Software", stage: "Proposal", value: 38500, close: "2027-01-09" },
  { name: "Annual license", org: "Kestrel Manufacturing", stage: "Negotiation", value: 120000, close: "2026-12-19", prob: 80 },
  { name: "Analytics add-on", org: "Summit Bank", stage: "Negotiation", value: 84000, close: "2026-12-30" },
  { name: "Lab system", org: "Larkspur Labs", stage: "Negotiation", value: 61500, close: "2026-12-05" },
  { name: "Renewal 2027", org: "Summit Bank", stage: "Won", value: 58000, close: "2026-12-08" },
  { name: "Site survey tools", org: "Ridgeway Builders", stage: "Won", value: 22400, close: "2026-12-03" },
  { name: "Crew training", org: "Falcon Air", stage: "Lost", value: 34000, close: "2026-11-21" },
  { name: "Booking engine", org: "Bluewater Hotels", stage: "Lost", value: 19500, close: "2026-11-14" },
].map((d) => ({ ...d, prob: d.prob ?? STAGES.find((s) => s.key === d.stage).prob }));

// Won per month, last 6 months including this one (December is partial).
const MONTHS = [
  { m: "Jul", revenue: 84200, deals: 3 },
  { m: "Aug", revenue: 112600, deals: 4 },
  { m: "Sep", revenue: 96300, deals: 3 },
  { m: "Oct", revenue: 141800, deals: 5 },
  { m: "Nov", revenue: 128400, deals: 4 },
  { m: "Dec", revenue: 80400, deals: 2 },
];

const FOLLOWUPS = [
  { text: "Send revised proposal", who: "Harbor Logistics", due: "2026-12-04", type: "email" },
  { text: "Call back about security review", who: "Lena Ortiz, Brightwell Health", due: "2026-12-07", type: "call" },
  { text: "Demo for the finance team", who: "Northwind Retail", due: "2026-12-11", type: "call" },
  { text: "Check contract redlines", who: "Kestrel Manufacturing", due: "2026-12-15", type: "note" },
  { text: "Intro call", who: "Priya Shah, Orchid Retail", due: "2026-12-18", type: "call" },
];

const ACTIVITY = [
  { type: "stage", text: "Moved from Negotiation to Won", who: "Renewal 2027, Summit Bank", when: "Today, 10:42" },
  { type: "call", text: "Call with Marcus Webb about rollout dates", who: "Atlas Freight", when: "Today, 09:15" },
  { type: "stage", text: "Moved from Proposal to Negotiation", who: "Annual license, Kestrel Manufacturing", when: "Yesterday, 16:20" },
  { type: "email", text: "Sent pricing for 200 extra seats", who: "Vantage Software", when: "Yesterday, 11:03" },
  { type: "note", text: "Budget approved for Q1, waiting on legal", who: "Copperline Steel", when: "Dec 7, 14:30" },
];

// Helpers
const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const moneyShort = (n) =>
  n >= 1e6 ? "$" + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M" : n >= 1000 ? "$" + Math.round(n / 1000) + "K" : "$" + n;
const shortDate = (iso) =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const isOpen = (d) => OPEN_STAGES.includes(d.stage);
const isLate = (d) => isOpen(d) && d.close < TODAY;
const expected = (d) => (d.value * d.prob) / 100;
const stage = (key) => STAGES.find((s) => s.key === key);
const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
const dealsIn = (key) => DEALS.filter((d) => d.stage === key);
const openDeals = DEALS.filter(isOpen);
const TOTALS = {
  openValue: sum(openDeals, (d) => d.value),
  openExpected: sum(openDeals, expected),
  openCount: openDeals.length,
  lateCount: DEALS.filter(isLate).length,
  wonThisMonth: MONTHS[5].revenue,
  wonLastMonth: MONTHS[4].revenue,
  dealsThisMonth: MONTHS[5].deals,
  dealsLastMonth: MONTHS[4].deals,
};
const stageTotals = (key) => {
  const ds = dealsIn(key);
  return { count: ds.length, value: sum(ds, (d) => d.value), expected: sum(ds, expected) };
};
const isOverdue = (f) => f.due < TODAY;

// Very small SVG chart helpers (the app itself will use Recharts).
function scale(values, w, h, padTop = 10, padBottom = 0) {
  const max = Math.max(...values) * 1.15;
  return (v) => padTop + (h - padTop - padBottom) * (1 - v / max);
}
function linePoints(values, w, h, padX = 0, padTop = 10) {
  const y = scale(values, w, h, padTop);
  const step = (w - padX * 2) / (values.length - 1);
  return values.map((v, i) => [padX + i * step, y(v)]);
}
const pathFrom = (pts) => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");

// Lucide-style icons as inline SVG.
const ICON_PATHS = {
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
  stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  handshake: '<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  columns: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
};
const icon = (name, size = 16, extra = "") =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${ICON_PATHS[name]}</svg>`;

// Show the view named in the URL hash: #dashboard (default) or #pipeline.
function showView() {
  const v = location.hash === "#pipeline" ? "pipeline" : "dashboard";
  document.querySelectorAll("[data-view]").forEach((el) => (el.hidden = el.dataset.view !== v));
  document.querySelectorAll("[data-nav]").forEach((el) => el.classList.toggle("active", el.dataset.nav === v));
}
window.addEventListener("hashchange", showView);

// Funnel: value of open deals that have reached this stage (this stage or a later open one).
const reached = (key) => {
  const keys = OPEN_STAGES.slice(OPEN_STAGES.indexOf(key));
  const ds = openDeals.filter((d) => keys.includes(d.stage));
  return { count: ds.length, value: sum(ds, (d) => d.value) };
};
