import type { Metrics, Symptom } from "./report";

export class Monitor {
  stats: Metrics = {};
  private seen = new Map<Symptom, number>();
  private inbound = 0;
  private progress = 0;
  private painted = 0;
  private lastFrame = -1;
  private start = 0;
  private frames = 0;
  private last = 0;
  private slow = 0;

  constructor(private report: (issue: Symptom) => void) {}
  private signal(issue: Symptom, now: number) {
    if (now - (this.seen.get(issue) ?? -Infinity) < 60000) return;
    this.seen.set(issue,now);
    this.report(issue);
  }
  sample(update: Metrics, now:number) {
    if (update.paint !== undefined && update.paint !== this.stats.paint) this.painted = now;
    if (update.repairs !== undefined && update.repairs >= 3 && update.repairs !== this.stats.repairs)
      this.signal("desync",now);
    Object.assign(this.stats,update);
    if (update.tick !== undefined) {
      if (!this.inbound) this.painted = this.progress = now;
      this.inbound = now;
    }
    if (update.engine !== undefined && update.engine !== this.lastFrame) {
      this.lastFrame = update.engine;
      this.progress = now;
    }

  }
  reset() {
    this.painted = this.inbound = this.last = this.start = this.frames = this.progress = this.slow = 0;
    this.lastFrame = -1;
    this.stats = {};
  }
  render(now: number) {
    if (!this.last) { this.last = this.start = now; return; }
    const gap = now - this.last;
    this.last = now;
    if (gap >= 500) {
      this.stats.gap = Math.round(gap);
      this.signal("slow",now);
    }
    this.frames++;
    if (now - this.start >= 1000) {
      this.stats.fps = Math.round(this.frames*1000/(now-this.start));
      this.frames = 0;
      this.start = now;
      this.slow = this.stats.fps < 20 ? this.slow + 1 : 0;
      if (this.slow >= 3) this.signal("slow",now);
    }
    if (this.inbound && now-this.progress >= 1500) {
      if (now-this.inbound >= 1500) this.signal("network",now);
      else this.signal("freeze",now);
    } else if (this.inbound && now-this.painted >= 1500 && now-this.inbound < 500) {
      this.signal("freeze",now);
    }
  }
}

export function fightSample(detail: Metrics | "reset") {
  window.dispatchEvent(new CustomEvent("kgt-fight-progress",{detail}));
}
