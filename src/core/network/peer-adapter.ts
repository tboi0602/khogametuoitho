"use client";

import type { DataConnection, Peer } from "peerjs";
import type { Transport, TransportStatus } from "./transport";
import { loadRtcConfiguration } from "./ice-config";

export type PeerHost = {
  peer: Peer;
  onConnection(listener: (transport: Transport, connection: DataConnection) => void): () => void;
  close(): void;
};

export class PeerTransport implements Transport {
  status: TransportStatus;
  private messageListeners = new Set<(message: unknown) => void>();
  private statusListeners = new Set<(status: TransportStatus) => void>();
  private encoder = new TextEncoder();
  private decoder = new TextDecoder();

  constructor(private connection: DataConnection, private peer: Peer) {
    this.status = connection.open ? "connected" : "connecting";
    connection.on("open", () => this.setStatus("connected"));
    connection.on("data", (data) => {
      let message = data;
      // PeerJS returns Uint8Array after reassembling a chunked binary message.
      if (data instanceof ArrayBuffer || data instanceof Uint8Array) {
        try {
          message = JSON.parse(this.decoder.decode(data));
        } catch {
          console.warn("[P2P] Invalid JSON payload", { bytes: data.byteLength });
          return;
        }
      }
      this.messageListeners.forEach((listener) => listener(message));
    });
    connection.on("close", () => this.setStatus("closed"));
    connection.on("error", (error) => {
      if (connection.open && error.type === "message-too-big") {
        console.warn("[P2P] Message exceeds channel size limit", { type: error.type });
        return;
      }
      this.setStatus("error");
    });
    peer.on("error", this.onPeerError);
    peer.on("disconnected", this.onPeerDisconnected);
  }

  private onPeerError = () => this.setStatus("error");
  private onPeerDisconnected = () => {
    if (this.status === "connecting") this.setStatus("error");
  };

  private setStatus(status: TransportStatus) {
    this.status = status;
    this.statusListeners.forEach((listener) => listener(status));
  }

  send(message: unknown) {
    if (this.status !== "connected" || !this.connection.open) return;
    const isSnapshot = !!message && typeof message === "object" && "type" in message && message.type === "GAME_STATE";
    let bytes: ArrayBuffer | undefined;
    try {
      if (this.connection.serialization === "binary") {
        // Keep JSON semantics and Unicode while PeerJS splits the binary payload.
        bytes = this.encoder.encode(JSON.stringify(message)).buffer;
      }
      this.connection.send(bytes ?? message);
    } catch (error) {
      if (!isSnapshot) throw error;
      console.warn("[P2P] Could not send game snapshot", { bytes: bytes?.byteLength, error });
    }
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
    this.peer.off("error", this.onPeerError);
    this.peer.off("disconnected", this.onPeerDisconnected);
    this.statusListeners.clear();
    this.connection.close();
    this.messageListeners.clear();
    this.setStatus("closed");
  }
}

export function waitForPeer(peer: Peer, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer);
      peer.off("open", opened);
      peer.off("error", failed);
      signal?.removeEventListener("abort", aborted);
      if (error) { peer.destroy(); reject(error); }
      else resolve();
    };
    const opened = () => finish();
    const failed = () => finish(new Error("Không kết nối được dịch vụ phòng. Hãy kiểm tra mạng và thử lại."));
    const aborted = () => finish(new Error("Đã hủy kết nối."));
    const timer = setTimeout(() => finish(new Error("Dịch vụ phòng không phản hồi. Hãy thử lại.")), 15_000);
    peer.once("open", opened);
    peer.once("error", failed);
    signal?.addEventListener("abort", aborted, { once: true });
    if (signal?.aborted) aborted();
  });
}

export async function createPeerHost(id: string, signal?: AbortSignal): Promise<PeerHost> {
  const config = await loadRtcConfiguration(signal);
  const { default: Peer } = await import("peerjs");
  const peer = new Peer(id, { debug: 1, config });
  await waitForPeer(peer, signal);
  const handlers = new Set<(transport: Transport, connection: DataConnection) => void>();
  peer.on("connection", (connection) => {
    const transport = new PeerTransport(connection, peer);
    handlers.forEach((handler) => handler(transport, connection));
  });
  return {
    peer,
    onConnection(listener) { handlers.add(listener); return () => handlers.delete(listener); },
    close() { handlers.clear(); peer.destroy(); },
  };
}

export async function connectToPeer(id: string, signal?: AbortSignal): Promise<{ peer: Peer; transport: Transport }> {
  const config = await loadRtcConfiguration(signal);
  const { default: Peer } = await import("peerjs");
  const peer = new Peer({ debug: 1, config });
  await waitForPeer(peer, signal);
  const connection = peer.connect(id, { reliable: true, serialization: "binary" });
  const transport = new PeerTransport(connection, peer);
  return { peer, transport };
}
