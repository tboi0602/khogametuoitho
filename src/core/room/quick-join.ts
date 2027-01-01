import { parseProtocolMessage, PROTOCOL_VERSION } from "../protocol/messages";
import type { Transport } from "../network/transport";
import type { connectToPeer } from "../network/peer-adapter";
import { getGame, type GameId } from "../../games/catalog";
import { hostPeerId } from "./room";
import { playUrl } from "./play-url";
import { PARTY_ROOM_KIND } from "../party/party-messages";

/** What a 4-digit code opens: a game's room or the shared room. */
export type FoundRoom = GameId | typeof PARTY_ROOM_KIND;

type Link = Awaited<ReturnType<typeof connectToPeer>>;
const unavailable = "Không tìm thấy phòng. Kiểm tra mã hoặc hỏi xem chủ phòng còn online không.";

// Discovery does not reserve a seat. HELLO still runs all normal admission checks.
export async function identifyRoom(channel: Transport, code: string, signal: AbortSignal) {
  let offMessage: (() => void) | undefined;
  let offStatus: (() => void) | undefined;
  let abort: (() => void) | undefined;
  try {
    return await new Promise<FoundRoom>((resolve, reject) => {
      abort = () => reject(new Error("Phòng chưa phản hồi. Hãy thử lại."));
      if (signal.aborted) return abort();
      signal.addEventListener("abort", abort, { once: true });
      offMessage = channel.subscribe(raw => {
        const reply = parseProtocolMessage(raw);
        if (reply?.type !== "ROOM_GAME" || reply.roomCode !== code) return;
        if (reply.payload.gameId === PARTY_ROOM_KIND) return resolve(PARTY_ROOM_KIND);
        const game = getGame(reply.payload.gameId);
        if (!game || game.online === false || game.status !== "available") {
          reject(new Error("Game này chưa mở phòng online."));
        } else resolve(game.id);
      });
      offStatus = channel.subscribeStatus(status => {
        if (status === "connected") {
          channel.send({ type: "ROOM_LOOKUP", protocol: PROTOCOL_VERSION, roomCode: code, payload: {} });
        } else if (status === "error" || status === "closed") {
          reject(new Error(channel.errorMessage || unavailable));
        }
      });
    });
  } finally {
    offMessage?.();
    offStatus?.();
    if (abort) signal.removeEventListener("abort", abort);
  }
}

function close(link: Link) {
  link.transport.close();
  link.peer.destroy();
}

// Keep the open WebRTC channel across the client-side navigation to /play/.
// A link opened in another tab cannot trigger an automatic join.
let pending: { code: string; gameId: GameId; link: Link; name?: string; timer: ReturnType<typeof setTimeout> } | undefined;

export function takeQuickJoin(gameId: string, code: string) {
  if (!pending || pending.gameId !== gameId || pending.code !== code) return;
  const { link, name, timer } = pending;
  clearTimeout(timer);
  pending = undefined;
  return { ...link, name };
}

/** Where the home page's code box sends the player once the room answered. */
export function foundRoomUrl(found: FoundRoom, code: string) {
  return found === PARTY_ROOM_KIND ? `/phong-chung/?room=${code}` : playUrl(found, "join", "setup", code);
}

export async function findRoom(code: string, signal: AbortSignal, playerName?: string) {
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
  const { connectToPeer } = await import("../network/peer-adapter");
  timeout.throwIfAborted();
  const link = await connectToPeer(hostPeerId(code), timeout);
  try {
    const gameId = await identifyRoom(link.transport, code, timeout);
    timeout.throwIfAborted();
    // The shared room page opens its own channel.
    if (gameId === PARTY_ROOM_KIND) { close(link); return gameId; }
    if (pending) {
      clearTimeout(pending.timer);
      close(pending.link);
    }
    const timer = setTimeout(() => {
      pending = undefined;
      close(link);
    }, 30000);
    pending = { code, gameId, link, name: playerName?.trim() || undefined, timer };
    return gameId;
  } catch (error) {
    close(link);
    throw error;
  }
}
