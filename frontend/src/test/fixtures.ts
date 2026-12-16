/** Sample API records for unit tests, typed against the generated schema. */
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DealDetail,
  Organization,
  OrganizationDetail,
} from "../api/types";

const STAMP = "2026-03-01T10:00:00";
const WHO = {
  created_at: STAMP,
  updated_at: STAMP,
  created_by_name: "Sample data",
  updated_by_name: "Sample data",
};

export function organization(overrides: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Acme",
    website: "https://acme.com",
    industry: "Software",
    notes: null,
    is_active: true,
    ...WHO,
    contact_count: 2,
    open_deal_count: 1,
    open_pipeline_value: 12500,
    ...overrides,
  };
}

export function contact(overrides: Partial<Contact> = {}): Contact {
  return {
    id: 10,
    name: "Ada Lovelace",
    email: "ada@acme.com",
    phone: "+1 (555) 200-1000",
    job_title: "CTO",
    organization_id: 1,
    organization_name: "Acme",
    organization_is_active: true,
    status: "lead",
    is_active: true,
    deactivated_with_org_id: null,
    ...WHO,
    ...overrides,
  };
}

export function deal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 100,
    name: "Acme platform",
    organization_id: 1,
    organization_name: "Acme",
    organization_is_active: true,
    contact_id: 10,
    contact_name: "Ada Lovelace",
    stage: "proposal",
    value: 12500,
    probability: 50,
    close_date: "2026-04-15",
    position: 1,
    expected_revenue: 6250,
    is_late: false,
    is_active: true,
    deactivated_with_org_id: null,
    ...WHO,
    ...overrides,
  };
}

export function activity(overrides: Partial<Activity> = {}): Activity {
  return {
    id: 1000,
    type: "call",
    contact_id: 10,
    contact_name: "Ada Lovelace",
    deal_id: 100,
    deal_name: "Acme platform",
    description: "Talked through pricing",
    occurred_at: "2026-03-02T09:30:00",
    follow_up_date: null,
    follow_up_done: false,
    follow_up_overdue: false,
    is_active: true,
    ...WHO,
    ...overrides,
  };
}

export function organizationDetail(
  overrides: Partial<OrganizationDetail> = {},
): OrganizationDetail {
  return { ...organization(), contacts: [contact()], deals: [deal()], ...overrides };
}

export function contactDetail(overrides: Partial<ContactDetail> = {}): ContactDetail {
  return { ...contact(), deals: [deal()], timeline: [activity()], ...overrides };
}

export function dealDetail(overrides: Partial<DealDetail> = {}): DealDetail {
  return {
    ...deal(),
    contact_status: "qualified",
    contact_is_active: true,
    timeline: [activity()],
    ...overrides,
  };
}

export function dashboard(overrides: Partial<Dashboard> = {}): Dashboard {
  const months = ["2025-10", "2025-11", "2025-12", "2026-01", "2026-02", "2026-03"];
  return {
    today: "2026-03-14",
    summary: { overdue_followups: 2, late_deals: 1 },
    revenue_this_month: 30000,
    revenue_last_month: 20000,
    deals_won_this_month: 3,
    deals_won_last_month: 2,
    open_pipeline_value: 250000,
    open_deal_count: 12,
    late_deal_count: 1,
    expected_revenue: 90000,
    stages: [
      { stage: "new", count: 3, value: 50000, expected_revenue: 5000 },
      { stage: "qualified", count: 3, value: 60000, expected_revenue: 15000 },
      { stage: "proposal", count: 3, value: 70000, expected_revenue: 35000 },
      { stage: "negotiation", count: 3, value: 70000, expected_revenue: 35000 },
    ],
    monthly: months.map((month, i) => ({
      month,
      revenue: (i + 1) * 5000,
      deals_won: i % 3,
      is_current: i === months.length - 1,
    })),
    funnel: [
      { stage: "new", count: 12, reached_value: 250000, carried_share: null },
      { stage: "qualified", count: 9, reached_value: 200000, carried_share: 80 },
      { stage: "proposal", count: 6, reached_value: 140000, carried_share: 70 },
      { stage: "negotiation", count: 3, reached_value: 70000, carried_share: 50 },
    ],
    followups: { overdue: [], upcoming: [] },
    recent_activity: [activity()],
    ...overrides,
  };
}

/** A token shaped like a real one, naming this person (`sub`), unsigned: the app reads who a
 * token names to spot another tab's change (AUTH-16); only the backend checks signatures. */
export function fakeToken(sub: string): string {
  const part = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${part({ alg: "none" })}.${part({ sub })}.test`;
}
