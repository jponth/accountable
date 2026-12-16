/** APP-08: "Jo Smith" is JS, "Cher" is C, "sam@example.com" is S. */
export function initials(name: string): string {
  const trimmed = name.trim();
  if (trimmed.includes("@") && !trimmed.includes(" ")) return trimmed.charAt(0).toUpperCase();
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}
