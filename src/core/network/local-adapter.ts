import type { Transport, TransportStatus } from "./transport";

class LocalTransport implements Transport {
  status: TransportStatus = "connected";
  peer?: LocalTransport;
  private listeners = new Set<(message: unknown) => void>();
  private statusListeners = new Set<(status: TransportStatus) => void>();

  send(message: unknown) {
    if (this.status !== "connected") return;
    queueMicrotask(() => this.peer?.listeners.forEach((listener) => listener(structuredClone(message))));
  }

  subscribe(listener: (message: unknown) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  subscribeStatus(listener: (status: TransportStatus) => void) {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => this.statusListeners.delete(listener);
  }

  close() {
    this.status = "closed";
    this.statusListeners.forEach((listener) => listener(this.status));
    this.listeners.clear();
  }
}

export function createLocalTransportPair(): [Transport, Transport] {
  const first = new LocalTransport();
  const second = new LocalTransport();
  first.peer = second;
  second.peer = first;
  return [first, second];
}
