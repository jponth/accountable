/** The only place the app calls fetch for records. JSON in and out, with the session's token. */
import { SessionChanged, endSession, getToken } from "./auth";

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  status: number;
  fieldErrors: FieldErrors;

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type ValidationDetail = { loc: (string | number)[]; msg: string };

function cleanMessage(msg: string): string {
  return msg.replace(/^Value error, /, "");
}

function parseError(status: number, body: unknown): ApiError {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (status === 422 && Array.isArray(detail)) {
    const fieldErrors: FieldErrors = {};
    for (const item of detail as ValidationDetail[]) {
      const field = String(item.loc[item.loc.length - 1] ?? "");
      if (field && !(field in fieldErrors)) fieldErrors[field] = cleanMessage(item.msg);
    }
    return new ApiError(status, "Some fields need attention", fieldErrors);
  }
  if (typeof detail === "string") return new ApiError(status, detail);
  return new ApiError(status, `Request failed (${status})`);
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  let token: string | null;
  try {
    token = await getToken();
  } catch (error) {
    // AUTH-16: never sent, so it can't be saved under someone else's name
    if (error instanceof SessionChanged) throw new ApiError(401, error.message);
    throw error;
  }
  if (token) headers.Authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Is it running?");
  }
  // AUTH-06: the API refused the token, so the session is over and sign-in shows
  if (response.status === 401) endSession();
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) throw parseError(response.status, body);
  return body as T;
}

export function query(
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "" && value !== false)
      search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}
