/**
 * Decides when an ad may come between two runs: never early on, never often, and not soon after an ad the player chose to watch.
 * Times are in milliseconds.
 */
export class AdBreaks {
  constructor({ first = 3, every = 3, gap = 180000 } = {}) {
    Object.assign(this, { every, gap, wait: first, last: -Infinity });
  }

  runDone() {
    this.wait -= 1;
  }

  due(now) {
    return this.wait <= 0 && now - this.last >= this.gap;
  }

  /** Call after any ad, chosen or not. */
  shown(now) {
    this.wait = this.every;
    this.last = now;
  }
}

export const adBreaks = new AdBreaks();
