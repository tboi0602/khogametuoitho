"use client";

import type { DataConnection, Peer } from "peerjs";
import type { Transport, TransportStatus } from "./transport";

export type PeerHost = {
  peer: Peer;
  onConnection(listener: (transport: Transport, connection: DataConnection) => void): () => void;
  close(): void;
};

class PeerTransport implements Transport {
  status: TransportStatus;
  private messageListeners = new Set<(message: unknown) => void>();
  private statusListeners = new Set<(status: TransportStatus) => void>();

  constructor(private connection: DataConnection) {
    this.status = connection.open ? "connected" : "connecting";
    connection.on("open", () => this.setStatus("connected"));
    connection.on("data", (data) => this.messageListeners.forEach((listener) => listener(data)));
    connection.on("close", () => this.setStatus("closed"));
    connection.on("error", () => this.setStatus("error"));
  }

  private setStatus(status: TransportStatus) {
    this.status = status;
    this.statusListeners.forEach((listener) => listener(status));
  }

  send(message: unknown) {
    if (this.status === "connected" && this.connection.open) this.connection.send(message);
  }

  subscribe(listener: (message: unknown) => void) {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  subscribeStatus(listener: (status: TransportStatus) => void) {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => this.statusListeners.delete(listener);
  }

  close() {
    this.connection.close();
    this.messageListeners.clear();
    this.setStatus("closed");
  }
}

export async function createPeerHost(id: string): Promise<PeerHost> {
  const { default: Peer } = await import("peerjs");
  const peer = new Peer(id, { debug: 1 });
  await new Promise<void>((resolve, reject) => {
    peer.once("open", () => resolve());
    peer.once("error", reject);
  });
  const handlers = new Set<(transport: Transport, connection: DataConnection) => void>();
  peer.on("connection", (connection) => {
    const transport = new PeerTransport(connection);
    handlers.forEach((handler) => handler(transport, connection));
  });
  return {
    peer,
    onConnection(listener) { handlers.add(listener); return () => handlers.delete(listener); },
    close() { handlers.clear(); peer.destroy(); },
  };
}

export async function connectToPeer(id: string): Promise<{ peer: Peer; transport: Transport }> {
  const { default: Peer } = await import("peerjs");
  const peer = new Peer({ debug: 1 });
  await new Promise<void>((resolve, reject) => {
    peer.once("open", () => resolve());
    peer.once("error", reject);
  });
  const connection = peer.connect(id, { reliable: true, serialization: "json" });
  const transport = new PeerTransport(connection);
  return { peer, transport };
}
