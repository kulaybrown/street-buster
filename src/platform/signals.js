/** Tells the game when to stop and when to carry on. There can be more than one reason to sleep, so it wakes when the last one is gone. */
export function createSignals() {
  const listeners = { pause: new Set(), resume: new Set(), back: new Set() };
  const reasons = new Set();
  const emit = (name) => listeners[name].forEach((fn) => fn());
  const on = (name) => (fn) => {
    listeners[name].add(fn);
    return () => listeners[name].delete(fn);
  };
  return {
    get asleep() {
      return reasons.size > 0;
    },
    sleep(reason) {
      const first = !reasons.size;
      reasons.add(reason);
      if (first) emit("pause");
    },
    wake(reason) {
      if (reasons.delete(reason) && !reasons.size) emit("resume");
    },
    back: () => emit("back"),
    onPause: on("pause"),
    onResume: on("resume"),
    onBack: on("back"),
    /** A hidden page always sleeps. */
    watchPage() {
      document.addEventListener("visibilitychange", () => (document.hidden ? this.sleep("hidden") : this.wake("hidden")));
    },
  };
}
