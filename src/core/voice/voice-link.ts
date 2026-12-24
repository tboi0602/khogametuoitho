import type { VoiceSignal } from "./voice-signal";

const MAX_BITRATE = 24_000;

/** Lets the sender go nearly silent on the wire while nobody speaks. */
export function withSilenceSuppression(sdp: string) {
  return sdp.replace(/(a=fmtp:\d+ [^\r\n]*useinbandfec=1)(?![^\r\n]*usedtx)/g, "$1;usedtx=1");
}

/** One direct audio connection to one other person. */
export class VoiceLink {
  readonly pc: RTCPeerConnection;
  private sender?: RTCRtpSender;
  private receiver?: RTCRtpReceiver;
  private early: RTCIceCandidateInit[] = [];
  private described = false;
  private closed = false;

  constructor(
    readonly id: string,
    config: RTCConfiguration,
    private track: MediaStreamTrack | null,
    private send: (signal: VoiceSignal) => void,
    onTrack: (track: MediaStreamTrack) => void,
    onState: (state: RTCPeerConnectionState) => void,
  ) {
    this.pc = new RTCPeerConnection(config);
    this.pc.onicecandidate = ({ candidate }) => {
      if (candidate) this.send({ kind: "ice", link: id, candidate: candidate.toJSON() });
    };
    this.pc.ontrack = (event) => { this.receiver = event.receiver; onTrack(event.track); };
    this.pc.onconnectionstatechange = () => { if (!this.closed) onState(this.pc.connectionState); };
  }

  async offer() {
    // Both directions are negotiated once, so turning a microphone on needs no new handshake.
    this.sender = this.pc.addTransceiver("audio", { direction: "sendrecv" }).sender;
    await this.sender.replaceTrack(this.track);
    await this.describe("offer", await this.pc.createOffer());
  }

  async accept(sdp: string) {
    await this.pc.setRemoteDescription({ type: "offer", sdp });
    const transceiver = this.pc.getTransceivers()[0];
    if (!transceiver) throw new Error("VOICE_OFFER_WITHOUT_AUDIO");
    transceiver.direction = "sendrecv";
    this.sender = transceiver.sender;
    await this.sender.replaceTrack(this.track);
    await this.describe("answer", await this.pc.createAnswer());
    await this.ready();
  }

  async answered(sdp: string) {
    await this.pc.setRemoteDescription({ type: "answer", sdp });
    await this.ready();
  }

  private async describe(kind: "offer" | "answer", description: RTCSessionDescriptionInit) {
    await this.pc.setLocalDescription(description);
    if (!this.closed) this.send({ kind, link: this.id, sdp: withSilenceSuppression(description.sdp ?? "") });
  }

  private async ready() {
    this.described = true;
    for (const candidate of this.early.splice(0)) await this.addCandidate(candidate);
    const parameters = this.sender?.getParameters();
    if (!parameters?.encodings?.length) return;
    parameters.encodings[0].maxBitrate = MAX_BITRATE;
    await this.sender!.setParameters(parameters).catch(() => { /* The browser keeps its default bitrate. */ });
  }

  async addCandidate(candidate: RTCIceCandidateInit) {
    if (!this.described) { if (this.early.length < 100) this.early.push(candidate); return; }
    await this.pc.addIceCandidate(candidate).catch(() => { /* One unusable route does not end the call. */ });
  }

  setTrack(track: MediaStreamTrack | null) {
    this.track = track;
    void this.sender?.replaceTrack(track).catch(() => { /* The link closed meanwhile. */ });
  }

  level() {
    return this.receiver?.getSynchronizationSources()[0]?.audioLevel ?? 0;
  }

  close() {
    this.closed = true;
    this.pc.onicecandidate = this.pc.ontrack = this.pc.onconnectionstatechange = null;
    this.pc.close();
  }
}
