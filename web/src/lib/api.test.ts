import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError, SESSION_EXPIRED_EVENT, api, setCsrfToken } from "./api";

function respond(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("api", () => {
  const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    setCsrfToken("");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("sends credentials and no CSRF header on reads", async () => {
    setCsrfToken("token");
    fetchMock.mockResolvedValue(respond(200, { ok: true }));

    await api<{ ok: boolean }>("/api/v1/admin/users");

    const [path, init] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/v1/admin/users");
    expect(init?.credentials).toBe("same-origin");
    expect(new Headers(init?.headers).has("x-csrf-token")).toBe(false);
  });

  test("adds the CSRF header and JSON content type to mutations", async () => {
    setCsrfToken("token");
    fetchMock.mockResolvedValue(respond(201, { id: "a" }));

    await api("/api/v1/admin/applications", { method: "POST", body: JSON.stringify({ name: "A" }) });

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get("x-csrf-token")).toBe("token");
    expect(headers.get("content-type")).toBe("application/json");
  });

  test("keeps an explicit content type", async () => {
    setCsrfToken("token");
    fetchMock.mockResolvedValue(respond(200, { ok: true }));

    await api("/api/v1/admin/system/restore", {
      method: "POST",
      headers: { "content-type": "application/x-ndjson" },
      body: new Blob(["x"]),
    });

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get("content-type")).toBe("application/x-ndjson");
  });

  test("throws ApiError with the server's code and message", async () => {
    fetchMock.mockResolvedValue(respond(403, { code: "forbidden", message: "no access" }));

    const cause = await api("/api/v1/admin/users").catch((error: unknown) => error);
    expect(cause).toBeInstanceOf(ApiError);
    expect(cause).toMatchObject({ status: 403, body: { code: "forbidden", message: "no access" } });
  });

  test("falls back to the status text when the error body is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("nope", { status: 502, statusText: "Bad Gateway" }));

    const cause = await api("/api/v1/admin/users").catch((error: unknown) => error);
    expect(cause).toMatchObject({ status: 502, body: { code: "request_failed", message: "Bad Gateway" } });
  });

  test("announces an expired session on any 401 and returns nothing on 204", async () => {
    const expired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);

    fetchMock.mockResolvedValueOnce(respond(401, { code: "unauthorized", message: "sign in" }));
    await expect(api("/api/v1/admin/users")).rejects.toBeInstanceOf(ApiError);
    expect(expired).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api("/api/v1/admin/users", { method: "DELETE" })).resolves.toBeUndefined();
    expect(expired).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(respond(403, { code: "forbidden", message: "no" }));
    await expect(api("/api/v1/admin/users")).rejects.toBeInstanceOf(ApiError);
    expect(expired).toHaveBeenCalledTimes(1);
  });
});
