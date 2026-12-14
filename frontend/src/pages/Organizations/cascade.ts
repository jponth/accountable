import { fetchDeactivatePreview } from "../../api/organizations";

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** "This will also make 4 contacts and 3 deals inactive." */
export async function cascadeMessage(organizationId: number): Promise<string> {
  const { contacts, deals } = await fetchDeactivatePreview(organizationId);
  const parts = [contacts && plural(contacts, "contact"), deals && plural(deals, "deal")].filter(
    Boolean,
  );
  if (!parts.length)
    return "It has no active contacts or open deals, so nothing else changes. Its won and lost deals keep counting.";
  return `This will also make ${parts.join(" and ")} inactive. Its won and lost deals stay active and keep counting.`;
}
