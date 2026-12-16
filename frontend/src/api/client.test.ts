import { afterEach, describe, expect, it, vi } from "vitest";
import * as auth from "./auth";
import { ApiError, api, query } from "./client";

function respond(status: number, body?: unknown) {
  const text = body === undefined ? "" : JSON.stringify(body);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(text, { status })),
  );
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error("Expected the request to fail");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("api", () => {
  it("sends JSON and returns the parsed body", async () => {
    respond(200, { id: 1 });
    await expect(api("/deals", { method: "POST", body: { name: "A" } })).resolves.toEqual({
      id: 1,
    });
    expect(fetch).toHaveBeenCalledWith("/api/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"name":"A"}',
    });
  });

  it("returns null for an empty body", async () => {
    respond(200);
    await expect(api("/deals/1/move")).resolves.toBeNull();
  });

  it("turns a 422 into one message per field, without Pydantic's prefix", async () => {
    respond(422, {
      detail: [
        { loc: ["body", "website"], msg: "Value error, Enter a web address, such as acme.com" },
        { loc: ["body", "website"], msg: "A second message for the same field" },
        { loc: ["body", "name"], msg: "This field is required" },
      ],
    });
    const error = await failure(api("/organizations"));
    expect(error.status).toBe(422);
    expect(error.fieldErrors).toEqual({
      website: "Enter a web address, such as acme.com",
      name: "This field is required",
    });
  });

  it("uses the server's message when it gives one", async () => {
    respond(404, { detail: "Deal not found" });
    expect((await failure(api("/deals/9"))).message).toBe("Deal not found");
  });

  it("falls back to the status when the server gives no message", async () => {
    respond(500);
    expect((await failure(api("/deals"))).message).toBe("Request failed (500)");
  });

  it("says the server can't be reached when the request doesn't get through", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const error = await failure(api("/deals"));
    expect(error.status).toBe(0);
    expect(error.message).toBe("Can't reach the server. Is it running?");
  });
});

describe("signed in", () => {
  it("never sends a request once another tab changed the session (AUTH-16)", async () => {
    vi.spyOn(auth, "getToken").mockRejectedValue(new auth.SessionChanged());
    respond(200, {});
    const error = await failure(api("/deals/1", { method: "PATCH", body: { name: "x" } }));
    expect(error.status).toBe(401);
    expect(error.message).toBe(auth.SESSION_CHANGED);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends the session's token with every request (AUTH-08)", async () => {
    vi.spyOn(auth, "getToken").mockResolvedValue("alex-token");
    respond(200, []);
    await api("/deals");
    expect(fetch).toHaveBeenCalledWith("/api/deals", {
      method: "GET",
      headers: { Authorization: "Bearer alex-token" },
      body: undefined,
    });
  });

  it("ends the session when the API answers 401 (AUTH-06)", async () => {
    const ended = vi.spyOn(auth, "endSession").mockImplementation(() => {});
    respond(401, { detail: "Not signed in" });
    expect((await failure(api("/deals"))).status).toBe(401);
    expect(ended).toHaveBeenCalledOnce();
  });

  it("leaves the session alone on other failures", async () => {
    const ended = vi.spyOn(auth, "endSession").mockImplementation(() => {});
    respond(404, { detail: "Deal not found" });
    await failure(api("/deals/9"));
    expect(ended).not.toHaveBeenCalled();
  });
});

describe("query", () => {
  it("leaves out empty and false values", () => {
    expect(query({ include_inactive: false, q: "", status: null, page: undefined })).toBe("");
    expect(query({ include_inactive: true, q: "ac me" })).toBe("?include_inactive=true&q=ac+me");
  });
});
