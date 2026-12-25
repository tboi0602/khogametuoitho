export type TransportStatus = "idle" | "connecting" | "connected" | "reconnecting" | "closed" | "error";

export const QUEUE_LIMIT = 16 * 1024;
export type LinkHealth = { route: "P2P" | "TURN" | null; queued: number };

export interface Transport {
  readonly errorMessage?: string;
  health?(playerId?: string): Promise<LinkHealth | undefined>;
  readonly status: TransportStatus;
  send(message: unknown): void;
  sendTo?(playerId: string, message: unknown): void;
  subscribe(listener: (message: unknown) => void): () => void;
  subscribeStatus(listener: (status: TransportStatus) => void): () => void;
  /** A channel that is still held but not carrying data, and its recovery. */
  subscribeLink?(listener: (up: boolean) => void): () => void;
  close(): void;
}
