/**
 * Writes the newest save, one write at a time. A failed write is not lost: it is tried again later, unless a newer one replaces it.
 * `delay` collects quick changes, such as dragging a slider, into one write.
 */
export class SaveKeeper {
  constructor(write, { delay = 0, retry = 10000 } = {}) {
    Object.assign(this, { write, delay, retry, next: null, busy: false, hurry: false, locked: false, timer: null });
  }

  put(save) {
    if (this.locked) return;
    this.next = save;
    if (this.delay) this.later(this.delay);
    else this.flush();
  }

  later(ms) {
    if (!this.busy) this.timer ??= setTimeout(() => this.flush(), ms);
  }

  /** Write now: the player is leaving. */
  async flush() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.busy) this.hurry = true;
    if (this.busy || !this.next) return;
    const save = this.next;
    this.next = null;
    this.busy = true;
    let wait = this.delay;
    try {
      await this.write(save);
    } catch (error) {
      console.warn("The game could not be saved. It will try again.", error);
      this.next ??= save;
      wait = Math.max(1000, error?.retryAfterMs || this.retry);
      this.hurry = false;
    }
    this.busy = false;
    if (!this.next) return;
    if (this.hurry) {
      this.hurry = false;
      this.flush();
    } else this.later(wait);
  }
}
