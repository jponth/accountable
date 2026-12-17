/** Every TanStack Query key, defined once. */

export const keys = {
  organizations: {
    all: ["organizations"] as const,
    list: (includeInactive = false) => ["organizations", "list", { includeInactive }] as const,
    detail: (id: number) => ["organizations", "detail", id] as const,
    preview: (id: number) => ["organizations", "preview", id] as const,
  },
  contacts: {
    all: ["contacts"] as const,
    list: (includeInactive = false) => ["contacts", "list", { includeInactive }] as const,
    detail: (id: number) => ["contacts", "detail", id] as const,
  },
  deals: {
    all: ["deals"] as const,
    list: (includeInactive = false) => ["deals", "list", { includeInactive }] as const,
    detail: (id: number) => ["deals", "detail", id] as const,
  },
  deliveries: {
    all: ["deliveries"] as const,
    list: (includeInactive = false) => ["deliveries", "list", { includeInactive }] as const,
    detail: (dealId: number) => ["deliveries", "detail", dealId] as const,
  },
  deliveryStages: () => ["deliveryStages"] as const,
  activities: {
    all: ["activities"] as const,
  },
  dashboard: () => ["dashboard"] as const,
  search: (q: string) => ["search", q] as const,
};
