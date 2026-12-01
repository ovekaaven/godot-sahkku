class MessagePortPolyfill {
	onmessage: ((message: any) => void) | undefined;

	close(): void {}

	endpoint: MessagePortPolyfill | undefined;

	postMessage(message: any): void {
		if (this.endpoint === undefined) return;
		const onmessage = this.endpoint.onmessage;
		if (onmessage === undefined) return;

		setTimeout(() => {
			onmessage(message);
		});
	}
}

class MessageChannelPolyfill {
	port1: MessagePortPolyfill;
	port2: MessagePortPolyfill;

	constructor() {
		this.port1 = new MessagePortPolyfill();
		this.port2 = new MessagePortPolyfill();
		this.port1.endpoint = this.port2;
		this.port2.endpoint = this.port1;
	}
}

if ((globalThis as any).MessageChannel === undefined) {
	(globalThis as any).MessagePort = MessagePortPolyfill;
	(globalThis as any).MessageChannel = MessageChannelPolyfill;
}
