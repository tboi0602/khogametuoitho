export type TransportStatus = "idle" | "connecting" | "connected" | "reconnecting" | "closed" | "error";

export interface Transport {
  readonly status: TransportStatus;
  send(message: unknown): void;
  sendTo?(playerId: string, message: unknown): void;
  subscribe(listener: (message: unknown) => void): () => void;
  subscribeStatus(listener: (status: TransportStatus) => void): () => void;
  close(): void;
}
