// Server-side fetch with retries for flaky upstream APIs (Yahoo Finance).
// Retries only on network errors and 5xx / 429 responses - a
// 4xx (e.g. unknown ticker/coin) is returned immediately, not retried.
// No data is invented here: after all attempts fail the caller gets the
// thrown error and must surface a stale/error state to the UI.

export async function fetchWithRetry(
  input: string,
  init: RequestInit = {},
  attempts = 3,
  backoffMs = 500
): Promise<Response> {
  let lastError: unknown = null
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(input, init)
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        return res
      }
      lastError = new Error(`Upstream HTTP ${res.status} for ${input}`)
    } catch (err) {
      lastError = err
    }
    if (i < attempts - 1) {
      await new Promise((r) => setTimeout(r, backoffMs * (i + 1)))
    }
  }
  throw lastError ?? new Error(`Fetch failed for ${input}`)
}
