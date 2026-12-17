import type { QueryClient } from "@tanstack/react-query";
import { keys } from "./keys";

/**
 * After any change, refresh every list a change could affect. Records link to each other
 * (a deal shows on its organization and contact, a stage change shows in timelines and the
 * dashboard), so the safe choice with this little data is to refresh all record queries.
 * Deliveries too: a deal's stage move or deactivation changes the Deliveries list.
 */
export function invalidateRecords(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: keys.organizations.all }),
    client.invalidateQueries({ queryKey: keys.contacts.all }),
    client.invalidateQueries({ queryKey: keys.deals.all }),
    client.invalidateQueries({ queryKey: keys.deliveries.all }),
    client.invalidateQueries({ queryKey: keys.deliveryStages() }),
    client.invalidateQueries({ queryKey: keys.activities.all }),
    client.invalidateQueries({ queryKey: keys.dashboard() }),
    client.invalidateQueries({ queryKey: ["search"] }),
  ]);
}
