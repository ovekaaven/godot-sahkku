export class MessagePort {
    onmessage: ((message: any) => void) | undefined;

    close(): void {}

    endpoint: MessagePort | undefined;

    postMessage(message: any): void {
        if (this.endpoint === undefined) return;
        const onmessage = this.endpoint.onmessage;
        if (onmessage === undefined) return;

        setTimeout(() => {
            onmessage(message);
        });
    }
}

export class MessageChannel {
    port1: MessagePort;
    port2: MessagePort;
    constructor() {
        this.port1 = new MessagePort();
        this.port2 = new MessagePort();
        this.port1.endpoint = this.port2;
        this.port2.endpoint = this.port1;
    }
}

(globalThis as any).MessageChannel = MessageChannel;
