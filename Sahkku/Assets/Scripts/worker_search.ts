import { JSWorker } from "godot.worker";
import { Move, searchDecision, SearchExecutor } from "sahkku";
import { SearchRequest, SearchResponse } from "./worker_protocol";

export const workerSearch: SearchExecutor = (engine, state, options) => {
    if (options.difficulty === "easy") return searchDecision(engine, state, options);
    options.signal?.throwIfAborted();
    return new Promise((resolve, reject) => {
        const worker = new JSWorker("Assets/Scripts/search_worker");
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
        /*
        worker.onmessageerror = () => {
            dispose();
            reject(new Error("Heuristic worker returned an unreadable message."));
        };
        */
        worker.onmessage = (message: SearchResponse) => {
            dispose();
            if (!message.ok) {
                reject(new Error(message.error));
                return;
            }
            const result = message.result;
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
