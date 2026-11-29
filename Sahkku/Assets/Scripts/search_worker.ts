import "./compat/message_channel"; // polyfill needed by searchDecision
import { JSWorkerParent } from "godot.worker";
import { executeSearchRequest, SearchRequest, SearchResponse } from "./worker_protocol";

if (JSWorkerParent !== undefined) {
    JSWorkerParent.onmessage = (request: SearchRequest) => {
        const send = (message: SearchResponse): void => JSWorkerParent!.postMessage(message);
        void executeSearchRequest(request).then(
            result => send({ok: true, result}),
            error => send({ok: false, error: error instanceof Error ? error.message : String(error)}),
        );
    }
}
