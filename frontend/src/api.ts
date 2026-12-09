export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Turns the backend's zod error tree into a readable sentence. */
function describeDetails(details: any): string {
  const messages: string[] = [];
  const walk = (node: any, path: string) => {
    if (!node || typeof node !== "object") return;
    for (const e of node.errors ?? []) messages.push(path ? `${path}: ${e}` : String(e));
    for (const [key, child] of Object.entries(node.properties ?? {})) walk(child, path ? `${path}.${key}` : key);
    (node.items ?? []).forEach((child: any, i: number) => walk(child, `${path}[${i}]`));
  };
  walk(details, "");
  return messages.slice(0, 3).join("; ");
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new ApiError("Cannot reach the server. Check your connection and try again.", 0);
  }

  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON response */ }

  if (!res.ok) {
    const detail = data?.details ? describeDetails(data.details) : "";
    const base = data?.error ?? (res.status >= 500 ? "Server error. Please try again." : "Request failed.");
    throw new ApiError(detail ? `${base} ${detail}` : base, res.status);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body)
};

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
