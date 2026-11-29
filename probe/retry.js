// Probe for the review comment format (P3 step 2). Closed without merge.
export async function withRetry(fn, max = 3) {
  for (let i = 0; i <= max; i++) {
    try { return await fn(); } catch (e) { if (i == max) throw e; }
  }
}
