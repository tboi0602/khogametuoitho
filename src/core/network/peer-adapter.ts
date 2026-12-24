"use client";

import type { DataConnection, Peer } from "peerjs";
import { QUEUE_LIMIT, type LinkHealth, type Transport, type TransportStatus } from "./transport";
import { recordSnapshot, recordIncoming, trackConnection } from "../game/performance-monitor";
import { compressSnapshot, readPacket } from "./snapshot-codec";
import { loadRtcConfiguration } from "./ice-config";

export type PeerHost = {
  directOnly: boolean;
  peer: Peer;
  onConnection(listener: (transport: Transport, connection: DataConnection) => void): () => void;
  close(): void;
};

// Each publish creates a fresh envelope. Only reuse bytes during its synchronous fan-out.
const encodedStates = new WeakMap<object, { raw: Uint8Array<ArrayBuffer>; compressed?: Uint8Array<ArrayBuffer> }>();

export class PeerTransport implements Transport {
  errorMessage?: string;
  status: TransportStatus;
  private messageListeners = new Set<(message: unknown) => void>();
  private statusListeners = new Set<(status: TransportStatus) => void>();
  private pending?: ArrayBuffer;
  private retry?: ReturnType<typeof setTimeout>;
  private draining?: RTCDataChannel;
  private iceLossTimer?: ReturnType<typeof setTimeout>;
  private untrack: () => void;
  private encoder = new TextEncoder();
  private decoder = new TextDecoder();

  constructor(private connection: DataConnection, private peer: Peer) {
    this.untrack = trackConnection(connection.peerConnection);
    this.status = connection.open ? "connected" : "connecting";
    connection.on("open", () => this.setStatus("connected"));
    // A vanished browser can leave an apparently open DataChannel for a
    // minute. Only a sustained ICE disconnect qualifies, never slow frames,
    // a missing signaling connection or late application-level ping replies.
    connection.on("iceStateChanged", (state) => {
      if (state !== "disconnected") {
        this.cancelIceLoss();
        return;
      }
      if (this.status !== "connected" || this.iceLossTimer !== undefined) return;
      this.iceLossTimer = setTimeout(() => {
        this.iceLossTimer = undefined;
        if (this.status === "connected" && connection.peerConnection?.iceConnectionState === "disconnected") {
          connection.close();
        }
      }, 10_000);
    });
    connection.on("data", (data) => {
      let message = data;
      // PeerJS returns Uint8Array after reassembling a chunked binary message.
      if (data instanceof ArrayBuffer || data instanceof Uint8Array) {
        try {
          recordIncoming(data.byteLength);
          message = JSON.parse(this.decoder.decode(readPacket(data)));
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

  private onPeerError = (error: { type?: string }) => {
    // PeerJS emits signaling errors on the shared Peer, including when a
    // different guest fails to join. Only this channel can end a live match.
    if (this.status === "connected" && this.connection.open) return;
    this.errorMessage = error.type === "peer-unavailable"
      ? "Không tìm thấy chủ phòng đang online với mã này. Phòng có thể đã đóng hoặc chủ phòng đã tải lại trang. Hãy dùng mã đang hiển thị trên máy chủ phòng."
      : error.type === "network" || error.type === "server-error" || error.type === "socket-error"
        ? "Mất kết nối tới dịch vụ ghép phòng. Hãy kiểm tra mạng rồi thử vào phòng lại."
        : error.type === "webrtc"
          ? "Không thiết lập được đường truyền tới chủ phòng. Hãy kiểm tra mạng và dịch vụ TURN."
          : undefined;
    console.warn("[P2P] Peer error", { type: error.type });
    this.setStatus("error");
  };
  private onPeerDisconnected = () => {
    if (this.status === "connecting") this.setStatus("error");
  };

  private cancelIceLoss() {
    clearTimeout(this.iceLossTimer);
    this.iceLossTimer = undefined;
  }

  private setStatus(status: TransportStatus) {
    if (status !== "connected") { this.cancelIceLoss(); this.clearPending(); this.untrack(); }
    this.status = status;
    this.statusListeners.forEach((listener) => listener(status));
  }

  private clearPending() {
    clearTimeout(this.retry);
    this.retry = undefined;
    if (this.draining) {
      this.draining.removeEventListener("bufferedamountlow", this.flush);
      this.draining.bufferedAmountLowThreshold = 0;
    }
    this.draining = undefined;
    this.pending = undefined;
  }

  private flush = () => {
    if (!this.pending || !this.connection.open) return this.clearPending();
    const channel = this.connection.dataChannel;
    const congested = channel?.bufferedAmount > QUEUE_LIMIT;
    if (congested || ("bufferSize" in this.connection && Number(this.connection.bufferSize) > 0)) {
      // Wake up when WebRTC drains instead of polling every 12 ms per guest.
      // Leave a nonzero PeerJS threshold alone. Keep a timer for its own queue.
      if (congested && !this.draining && channel?.addEventListener && !channel.bufferedAmountLowThreshold) {
        channel.bufferedAmountLowThreshold = QUEUE_LIMIT / 2;
        channel.addEventListener("bufferedamountlow", this.flush);
        this.draining = channel;
      }
      if (this.retry === undefined) this.retry = setTimeout(() => {
        this.retry = undefined;
        this.flush();
      }, congested && this.draining ? 100 : 12);
      return;
    }
    const packet = this.pending;
    this.clearPending();
    try { this.connection.send(packet); }
    catch (error) { console.warn("[P2P] Snapshot send failed", error); }
  };

  async health(): Promise<LinkHealth> {
    const channel = this.connection.dataChannel;
    const report = await this.connection.peerConnection?.getStats().catch(() => undefined);
    let route: LinkHealth["route"] = null;
    if (report) {
      let selected: string | undefined;
      report.forEach(stat => {
        if (stat.type === "transport" && stat.selectedCandidatePairId) selected = stat.selectedCandidatePairId;
      });
      report.forEach(stat => {
        if (stat.type !== "candidate-pair" || stat.state !== "succeeded" ||
            (selected ? stat.id !== selected : !stat.nominated)) return;
        const local = report.get(stat.localCandidateId)?.candidateType;
        const remote = report.get(stat.remoteCandidateId)?.candidateType;
        if (local === "relay" || remote === "relay") route = "TURN";
        else if (local && remote) route = "P2P";
      });
    }
    return { route, queued: channel?.bufferedAmount ?? 0 };
  }

  send(message: unknown) {
    if (this.status !== "connected" || !this.connection.open) return;
    const isSnapshot = !!message && typeof message === "object" && "type" in message && message.type === "GAME_STATE";
    let bytes: ArrayBuffer | undefined;
    try {
      if (this.connection.serialization === "binary") {
        // Keep JSON semantics and Unicode while PeerJS splits the binary payload.
        const reusable = isSnapshot && "replaceable" in message && message.replaceable === true;
        let packet = reusable ? encodedStates.get(message) : undefined;
        if (!packet) {
          packet = { raw: this.encoder.encode(JSON.stringify(message)) };
          if (reusable) {
            encodedStates.set(message, packet);
            queueMicrotask(() => encodedStates.delete(message));
          }
        }
        if (isSnapshot && this.connection.metadata?.snapshotDeflate === 1) {
          packet.compressed ??= compressSnapshot(packet.raw);
          bytes = packet.compressed.buffer;
        } else bytes = packet.raw.buffer;
        if (isSnapshot) recordSnapshot(packet.raw.length, bytes.byteLength, this.connection.dataChannel?.bufferedAmount ?? 0, !!this.pending);
      }
      if (isSnapshot) {
        if (bytes && "replaceable" in message && message.replaceable === true) {
          this.pending = bytes;
          // A fresh simulation snapshot is also an opportunity to flush.
          // Background tabs can delay the retry timer by a second or more.
          this.flush();
          return;
        }
        this.clearPending();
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
  const { directOnly = false, ...config } = await loadRtcConfiguration(signal);
  const { default: Peer } = await import("peerjs");
  const peer = new Peer(id, { debug: 1, config });
  await waitForPeer(peer, signal);
  const handlers = new Set<(transport: Transport, connection: DataConnection) => void>();
  peer.on("connection", (connection) => {
    const transport = new PeerTransport(connection, peer);
    handlers.forEach((handler) => handler(transport, connection));
  });
  return {
    peer, directOnly,
    onConnection(listener) { handlers.add(listener); return () => handlers.delete(listener); },
    close() { handlers.clear(); peer.destroy(); },
  };
}

export async function connectToPeer(id: string, signal?: AbortSignal): Promise<{ peer: Peer; transport: Transport; directOnly: boolean }> {
  const { directOnly = false, ...config } = await loadRtcConfiguration(signal);
  const { default: Peer } = await import("peerjs");
  const peer = new Peer({ debug: 1, config });
  await waitForPeer(peer, signal);
  const connection = peer.connect(id, { reliable: true, serialization: "binary", metadata: { snapshotDeflate: 1 } });
  const transport = new PeerTransport(connection, peer);
  return { peer, transport, directOnly };
}
