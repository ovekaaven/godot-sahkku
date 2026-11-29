export class AbortSignal {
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
}

export class AbortController {
    signal: AbortSignal = new AbortSignal();

    abort(reason?: any): void {
        if (this.signal.aborted) return;

        this.signal.aborted = true;
        this.signal.reason = reason ?? new Error("AbortError");

        this.signal.dispatchEvent();
    }
}