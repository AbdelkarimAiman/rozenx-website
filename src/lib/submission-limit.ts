// Contact submission limit, per rolling hour. Counted from stored inquiries.
export const SUBMISSION_WINDOW_MS = 60 * 60 * 1000;
export const SUBMISSIONS_PER_VISITOR = 5;
export const SUBMISSIONS_PER_EMAIL = 3;
export function rateLimitHeaders(
  limit: number,
  resetAtMs: number,
  nowMs: number,
): Record<string, string> {
  return {
    "Retry-After": String(Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000))),
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": "0",
    "X-RateLimit-Reset": String(Math.ceil(resetAtMs / 1000)),
  };
}
