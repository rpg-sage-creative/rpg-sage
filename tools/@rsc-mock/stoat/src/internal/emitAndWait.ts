/** The minimal emitter surface `emitAndWait` needs — satisfied by stoat.js's AsyncEventEmitter-based Client. */
export type EmitterLike = {
	rawListeners(eventName: string): unknown[];
	removeListener(eventName: string, listener: (...args: unknown[]) => void): unknown;
};

/**
 * Dispatches an event like EventEmitter#emit, but awaits any promises the listeners return so
 * `await client.invoke(...)` resolves only after async handlers (and anything they send) finish.
 * `once` listeners fire exactly once; the first listener rejection is thrown after all settle.
 */
export async function emitAndWait(emitter: EmitterLike, event: string, ...args: unknown[]): Promise<void> {
	const rawListeners = emitter.rawListeners(event);
	const pending: Promise<unknown>[] = [];

	for (const rawListener of rawListeners) {
		const listener = rawListener as ((...args: unknown[]) => unknown) & { listener?: (...args: unknown[]) => unknown };
		const isOnce = typeof listener.listener === "function";
		const fn = (isOnce ? listener.listener! : listener) as (...args: unknown[]) => unknown;
		if (isOnce) {
			emitter.removeListener(event, fn);
		}
		try {
			const result = fn(...args);
			if (result && typeof (result as Promise<unknown>).then === "function") {
				pending.push(result as Promise<unknown>);
			}
		} catch (err) {
			pending.push(Promise.reject(err));
		}
	}

	const results = await Promise.allSettled(pending);
	for (const result of results) {
		if (result.status === "rejected") {
			throw result.reason;
		}
	}
}