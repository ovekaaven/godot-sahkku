export {};

declare global {
	class AbortSignal {
		aborted: boolean;
		reason?: any;

		throwIfAborted(): void;
		addEventListener(type: string, listener: () => void,
						 options?: {
							 capture?: boolean;
							 once?: boolean;
							 passive?: boolean;
						 } | boolean): void;
		removeEventListener(type: string, listener: () => void,
							options?: {
								capture?: boolean;
							} | boolean): void;
		dispatchEvent(): boolean;
	}

	class AbortController {
		signal: AbortSignal;
		abort(reason?: any): void;
	}
}

class AbortSignalPolyfill {
	aborted: boolean = false;
	reason?: any;

	throwIfAborted(): void {
		if (this.aborted) {
			throw this.reason;
		}
	}

	listeners: Set<() => void> = new Set();

	addEventListener(type: string, listener: () => void,
					 options?: {
						 capture?: boolean;
						 once?: boolean;
						 passive?: boolean;
					 } | boolean): void {
		this.listeners.add(listener);
	}

	removeEventListener(type: string, listener: () => void,
						options?: {
							capture?: boolean;
						} | boolean): void {
		this.listeners.delete(listener);
	}

	dispatchEvent(): boolean {
		const listeners = this.listeners;
		for (const listener of listeners) {
			listener();
		}
		return false;
	}
};

class AbortControllerPolyfill {
	signal: AbortSignalPolyfill = new AbortSignalPolyfill();

	abort(reason?: any): void {
		if (this.signal.aborted) return;

		this.signal.aborted = true;
		this.signal.reason = reason ?? new Error("AbortError");

		this.signal.dispatchEvent();
	}
};

if ((globalThis as any).AbortController === undefined) {
	(globalThis as any).AbortSignal = AbortSignalPolyfill;
	(globalThis as any).AbortController = AbortControllerPolyfill;
}
