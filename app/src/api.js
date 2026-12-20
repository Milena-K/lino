export const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000"

export class UnauthorizedError extends Error {
  constructor() { super("Unauthorized"); this.name = "UnauthorizedError" }
}

export async function apiFetch(path, { json, headers = {}, ...opts } = {}) {
  const res = await fetch(API_BASE + path, {
    credentials: "include",
    ...opts,
    headers: json !== undefined ? { "Content-Type": "application/json", ...headers } : headers,
    body: json !== undefined ? JSON.stringify(json) : opts.body,
  })
  if (res.status === 401) {
    console.log("throwing here")
    throw new UnauthorizedError()
  }
  return res
}
