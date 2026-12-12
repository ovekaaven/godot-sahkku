import { Move, searchDecision, SearchExecutor, SearchRequest, SearchResponse } from "sahkku";
import { FileAccess, ResourceLoader } from "godot";

interface MessageEvent<T = any> {
	readonly data: T;
}

declare var Blob: {
	new (blobParts?: any[], options?: { type?: string }): any;
};

declare var URL: {
	createObjectURL(obj: any): string;
	revokeObjectURL(url: string): void;
};

declare var Worker: {
	new (scriptURL: string): {
		onmessage: ((event: { data: any }) => void) | null;
		onerror: ((error: any) => void) | null;
		onmessageerror: ((error: any) => void) | null;
		postMessage(message: any, transfer?: any[]): void;
		terminate(): void;
	};
};

function getWorkerCode(): string {
	const dir = "res://node_modules/sahkku/dist-lib/assets/";
	const files = ResourceLoader.list_directory(dir);
	for (let i: number = 0; i < files.size(); i++) {
		const file = files.get(i);
		if (file.match("search.worker-.*\\.js")) {
			return FileAccess.get_file_as_string(dir + file);
		}
	}
	return "";
}

/** One worker per in-flight decision: abort physically stops CPU work, not just its eventual answer. */
export const browserSearch: SearchExecutor = (engine, state, options) => {
	if (options.difficulty === "easy") return searchDecision(engine, state, options);
	options.signal?.throwIfAborted();
	return new Promise((resolve, reject) => {
		const workerCode = getWorkerCode();
		if (!workerCode) {
			reject("Could not load worker script")
			return;
		}
		const blob = new Blob([workerCode], { type: "application/javascript" });
		const blobUrl = URL.createObjectURL(blob);
		const worker = new Worker(blobUrl);
		URL.revokeObjectURL(blobUrl);
		const dispose = (): void => {
			options.signal?.removeEventListener("abort", abort);
			worker.terminate();
		};
		const abort = (): void => {
			dispose();
			reject(options.signal?.reason ?? new Error("AbortError"));
		};
		options.signal?.addEventListener("abort", abort, { once: true });
		worker.onerror = event => {
			dispose();
			reject(new Error(`Heuristic worker failed: ${event.message}`));
		};
		worker.onmessageerror = () => {
			dispose();
			reject(new Error("Heuristic worker returned an unreadable message."));
		};
		worker.onmessage = (event: MessageEvent<SearchResponse>) => {
			dispose();
			if (!event.data.ok) {
				reject(new Error(event.data.error));
				return;
			}
			const result = event.data.result;
			resolve({ ...result, move: result.move ?
					new Move(result.move.pieceId, result.move.targetPlaceIndex) : null });
		};
		try {
			const request: SearchRequest = {
				rules: JSON.stringify(engine.rules), state, difficulty: options.difficulty,
				action: options.action, moves: options.moves,
				tieSeed: options.tieSeed ?? 0,
				recentPositions: options.recentPositions,
			};
			worker.postMessage(request);
		}
		catch (error) {
			dispose();
			reject(error);
		}
	});
};
