// Tries AI models in order, each with a hard time limit, and returns the first answer.
// Pure (no keys, no server-only), so the order and the time limits can be tested on their own.

export type Attempt<T> = { model: string; budgetMs: number; run: (budgetMs: number) => Promise<T | null> };

/** The first model that answers within its budget wins. Null if none does. */
export async function firstAnswer<T>(attempts: Attempt<T>[]): Promise<{ data: T; model: string } | null> {
  for (const a of attempts) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The model gets its budget to answer; a small grace covers the network, then we move on regardless.
    const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), a.budgetMs + 750); });
    const data = await Promise.race([a.run(a.budgetMs).catch(() => null), late]);
    clearTimeout(timer);
    if (data !== null && data !== undefined) return { data, model: a.model };
  }
  return null;
}
