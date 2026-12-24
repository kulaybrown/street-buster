/**
 * The soundtrack: fast heavy metal, a different kind for every stage, written as one line of steps per bar.
 * A bar is 16 steps, or 12 in songs with `steps: 12`, which gives them a rolling, three-to-a-beat feel.
 *
 * Riff steps are frets on the lowest string:  0 = palm-muted chug,  3* = open power chord,  7' = single open note,
 * 0+ and 0% = the sixth and seventh of a boogie riff,  "." = keep ringing,  "-" = silence.
 * Lead steps are semitones above the lead octave, with the same "." and "-".
 * Drum bars name a beat from BEATS. The bass always doubles the riff.
 *
 * Song options: tone = guitar sound, voice = what plays the lead, keys = what plays the `pad` chords (one per bar). See band.js.
 */
export const STEPS = 16;
export const stepsOf = (song) => song.steps || STEPS;

/** k = kick, s = snare and toms, c = cymbal, p = extra metal (a = anvil, b = cowbell, g = great bell). "r" as the kick line locks the kick drum to the riff. */
export const BEATS = {
  thrash: { k: "x...x...x...x...", s: "..x...x...x...x.", c: "h.h.h.h.h.h.h.h." },
  gallop: { k: "x.xxx.xxx.xxx.xx", s: "....x.......x...", c: "h...h...h...h..." },
  double: { k: "xxxxxxxxxxxxxxxx", s: "....x.......x...", c: "r.r.r.r.r.r.r.r." },
  drive: { k: "r", s: "....x.......x...", c: "o...o...o...o..." },
  rock: { k: "x.....x.x.x...x.", s: "....x.......x...", c: "h.h.h.h.h.h.h.o." },
  half: { k: "r", s: "........x.......", c: "n...n...n...n..." },
  fill: { k: "x...x...x...x...", s: "....x...xx1122x3", c: "h...h..........." },
  roll: { k: "xxxxxxxxxxxxxxxx", s: "x.x.x.x.x11x22x3", c: "................" },
  stop: { k: "x.......x..x..x.", s: "....x.......xxxx", c: "n.......n......." },
  // Building site: hammers on the beat.
  hammer: { k: "r", s: "........x.......", c: "o...o...o...o...", p: "a...a...a...a..." },
  // Scrapyard: punk drumming, and a stomp with a cowbell.
  punk: { k: "x..x..x.x..x..x.", s: "....x.......x...", c: "o.o.o.o.o.o.o.o." },
  stomp: { k: "x.....x.x..x....", s: "....x.......x...", c: "o...o...o...o...", p: "b...b...b...b..." },
  // The cage: tribal toms and a bell.
  tribal: { k: "x..x..x.x..x..x.", s: "..1..2..1.2.3.33", c: "n...............", p: "g..............." },
  doom: { k: "r", s: "........x.....23", c: "n.......n.......", p: "g..............." },
  // The foundry: machines, and drums at full speed.
  machine: { k: "r", s: "....x.......x...", c: "h.h.h.h.h.h.h.h.", p: "a.....a...a....." },
  blast: { k: "x.x.x.x.x.x.x.x.", s: ".x.x.x.x.x.x.x.x", c: "r...r...r...r..." },
  crush: { k: "r", s: "........x.......", c: "n...n...n...n...", p: "a.......a.....a." },
  // Three to a beat: garage shuffles and a jig for the docks.
  shuffle: { k: "x.xx.xx.xx.x", s: "...x.....x..", c: "r.rr.rr.rr.r" },
  shuffleFill: { k: "x..x..x..x..", s: "...x..x11x23", c: "o..o........" },
  shuffleStop: { k: "x.....x....x", s: "...x.....x..", c: "n.....n.....", p: "b..b..b..b.." },
  jig: { k: "x.....x.....", s: "...x.....x..", c: "h.hh.hh.hh.h" },
  reel: { k: "xxxxxxxxxxxx", s: "...x.....x..", c: "o..o..o..o.." },
  jigStomp: { k: "r", s: "......x.....", c: "n..n..n..n.." },
  jigFill: { k: "x..x..x..x..", s: "x.xx.x112233", c: "o..........." },
};

const chug = (r) => `${r}* . . ${r} ${r} ${r} ${r}* . . ${r} ${r} ${r} ${r}* . ${r} ${r}`;
const ride = (r) => `${r}* . ${r} ${r} ${r} ${r} ${r} ${r} ${r}* . ${r} ${r} ${r} ${r} ${r} ${r}`;
const hold = (r) => `${r}* . . . . . . . . . . . ${r} ${r} ${r} ${r}`;
/** Sweep up and down a chord in sixteenths. */
const sweep = (a, b, c, d) => `${a} ${b} ${c} ${d} ${c} ${b} ${a} ${b} ${c} ${d} ${c} ${b} ${a} ${b} ${c} ${b}`;
const run = (...notes) => notes.join(" ");
/** One note picked as fast as the hand can go. */
const trem = (r) => Array(16).fill(`${r}'`).join(" ");
// Twelve-step patterns: a boogie shuffle, pushed chords, and a gallop for the jig.
const boogie = (r) => `${r}* . ${r} ${r}+ . ${r} ${r}% . ${r} ${r}+ . ${r}`;
const push = (r) => `${r}* . . . . ${r} ${r}* . ${r} ${r} . ${r}`;
const canter = (r) => `${r}* . ${r} ${r} ${r} ${r} ${r}* . ${r} ${r} ${r} ${r}`;

export const SONGS = {
  // Menus: a galloping anthem with twin guitars.
  title: {
    bpm: 164, low: 40, scale: "minor", order: ["A", "A", "B", "C", "B", "C", "D"],
    parts: {
      A: { riff: ["0 . 0 0 0 . 0 0 0 . 0 0 3* . 5* .", "0 . 0 0 0 . 0 0 0 . 0 0 7* . 5* .", "0 . 0 0 0 . 0 0 0 . 0 0 3* . 5* .", "8* . . . . . . . 10* . . . . . 11' ."], drums: ["gallop", "gallop", "gallop", "fill"] },
      B: {
        riff: [chug(0), chug(8), chug(10), chug(7)], drums: ["double", "double", "double", "double"],
        lead: ["7 . . . . . 3 . 7 . 8 . 10 . 8 .", "7 . . . 3 . . . 0 . . . 3 . 7 .", "10 . . . . . 5 . 10 . 12 . 14 . 12 .", "11 . . . 7 . . . 6 . . . 7 . 11 ."],
      },
      C: {
        riff: [chug(0), chug(8), chug(3), chug(10)], drums: ["double", "double", "double", "fill"],
        lead: ["12 . . . 10 . 8 . 7 . . . 8 . 10 .", "12 . . . 15 . . . 14 . 12 . 10 . 8 .", "7 . . . 10 . . . 15 . 14 . 12 . 10 .", "14 . . . . . 12 . 10 . 9 . 10 . . ."],
      },
      D: { riff: ["0 . . 0 . . 0 . 3* . . . 0 0 0 0", "0 . . 0 . . 0 . 5* . . . 0 0 0 0", "0 . . 0 . . 0 . 6* . 5* . 3* . 0 0", "0* . . . . . . . 0 0 0 0 0 0 0 0"], drums: ["half", "half", "half", "roll"] },
    },
  },

  // Back Alley: straight thrash.
  street: {
    bpm: 186, low: 40, scale: "minor", order: ["A", "A2", "B", "B", "A", "C", "C", "D"],
    parts: {
      A: { riff: ["0 . 0 0 0 . 0 0 3* . . 0 0 . 2* .", "0 . 0 0 0 . 0 0 5* . . 0 0 . 3* .", "0 . 0 0 0 . 0 0 3* . . 0 0 . 2* .", "0 . 0 0 0 . 0 0 7* . 6* . 5* . 3* ."], drums: ["thrash", "thrash", "thrash", "thrash"] },
      A2: { riff: ["0 0 0 0 3* . 0 0 0 0 5* . 0 0 3* .", "0 0 0 0 7* . 0 0 0 0 6* . 5* . 3* .", "0 0 0 0 3* . 0 0 0 0 5* . 0 0 3* .", "0 0 0 0 10* . 8* . 7* . 5* . 3* . 2* ."], drums: ["double", "double", "double", "fill"] },
      B: {
        riff: [chug(0), chug(8), chug(10), chug(7)], drums: ["double", "double", "double", "fill"],
        lead: ["7 . . . 3 . . . 7 . 8 . 7 . 3 .", "8 . . . 3 . . . 8 . 10 . 8 . 7 .", "10 . . . 5 . . . 10 . 12 . 10 . 8 .", "7 . . . . . 3 . 2 . . . 3 . 6 ."],
      },
      C: {
        riff: [ride(0), ride(8), ride(10), ride(7)], drums: ["thrash", "thrash", "thrash", "roll"], solo: true,
        lead: [sweep(0, 3, 7, 12), sweep(3, 8, 12, 15), sweep(5, 10, 14, 17), sweep(6, 11, 14, 18)],
      },
      D: { riff: ["0 . . . 0 . . 0 . . 0 . 1* . . .", "0 . . . 0 . . 0 . . 0 . 6* . 5* .", "0 . . . 0 . . 0 . . 0 . 1* . . .", "0 0 0 . 0 0 0 . 0 0 0 . 3* . 2* ."], drums: ["half", "half", "half", "stop"] },
    },
  },

  // City Garage: a hot rod shuffle, boogie played at metal speed.
  hotrod: {
    bpm: 190, low: 45, steps: 12, scale: "mixolydian", tone: "crunch", order: ["A", "A", "B", "C", "A", "D", "E", "C"],
    parts: {
      A: { riff: [boogie(0), "0* . 0 0+ . 0 3* . 0 4' . 0", boogie(0), "0* . 0 3' . 4' 7' . 5' 3' . 0"], drums: ["shuffle", "shuffle", "shuffle", "shuffleFill"] },
      B: {
        riff: [boogie(5), boogie(0), boogie(7), boogie(5)], drums: ["shuffle", "shuffle", "shuffle", "shuffleFill"],
        lead: ["12 . 9 5 . 9 12 . . 14 . 12", "16 . . 12 . 9 7 . . 4 . 7", "14 . 11 7 . 11 14 . 16 14 . 11", "17 . 14 12 . 9 12 . . . . ."],
      },
      C: {
        riff: [push(9), push(5), push(0), push(7)], drums: ["shuffle", "shuffle", "shuffle", "shuffleFill"],
        lead: ["16 . . 14 . 12 9 . . 12 . 14", "17 . . 16 . 14 12 . . 9 . 12", "16 . . . . 14 16 . 19 16 . 12", "14 . . . . . 11 . 14 19 . 14"],
      },
      D: {
        riff: [boogie(0), boogie(0), boogie(5), boogie(7)], drums: ["shuffle", "shuffle", "shuffle", "shuffleFill"], solo: true,
        lead: [run(12, 15, 16, 19, 16, 15, 12, 9, 7, 9, 12, 15), run(16, 12, 9, 12, 16, 19, 21, 19, 16, 19, 16, 12), run(17, 14, 9, 14, 17, 21, 17, 14, 9, 14, 17, 21), run(19, 16, 14, 11, 14, 16, 19, 23, 19, 16, 14, 11)],
      },
      E: { riff: ["0* . - . . 0 3* . - . . 4'", "0* . - . . 0 5* . - 3* . 4'", "0* . - . . 0 3* . - . . 4'", "7* . - 7* . - 5* . 5 3' . 4'"], drums: ["shuffleStop", "shuffleStop", "shuffleStop", "shuffleFill"] },
    },
  },

  // Harbour Pier: folk metal. A fiddle and a squeezebox dance a jig over the guitars.
  shanty: {
    bpm: 174, low: 38, steps: 12, scale: "dorian", voice: "fiddle", keys: "squeezebox", order: ["A", "A", "B", "B", "C", "A", "D", "B"],
    parts: {
      A: {
        riff: [canter(0), canter(10), canter(0), "10* . 10 10 10 10 0* . 0 0 0 0"], drums: ["jig", "jig", "jig", "jigFill"], pad: [[12, 15, 19], [10, 14, 17], [12, 15, 19], [10, 14, 17]],
        lead: ["12 . 7 7 . 5 3 . 5 7 . .", "10 . 5 5 . 3 2 . 3 5 . .", "12 . 7 7 9 7 5 3 5 7 . 10", "10 . 5 2 . 5 0 . . . . ."],
      },
      B: {
        riff: [canter(3), canter(10), canter(0), canter(7)], drums: ["reel", "reel", "reel", "jigFill"], pad: [[15, 19, 22], [10, 14, 17], [12, 15, 19], [14, 19, 22]],
        lead: ["15 . 15 15 14 12 10 . 12 14 . 15", "14 . 14 14 12 10 5 . 10 14 . .", "12 . 12 12 10 9 7 . 5 3 . 5", "7 . 10 14 . 10 7 . . 2 . 7"],
      },
      C: { riff: ["0* . . 0* . . 0* . 0 0 0 0", "0* . . 0* . . 3* . . 5* . .", "0* . . 0* . . 0* . 0 0 0 0", "7* . . 5* . . 3* . . 2' . ."], drums: ["jigStomp", "jigStomp", "jigStomp", "jigFill"] },
      D: {
        riff: [canter(0), canter(8), canter(3), canter(10)], drums: ["reel", "reel", "reel", "jigFill"], solo: true,
        lead: [run(0, 3, 7, 12, 7, 3, 7, 12, 15, 12, 7, 3), run(3, 8, 12, 15, 12, 8, 12, 15, 20, 15, 12, 8), run(3, 7, 10, 15, 10, 7, 10, 15, 19, 15, 10, 7), run(5, 10, 14, 17, 14, 10, 14, 17, 22, 17, 14, 10)],
      },
    },
  },

  // Tower Site: heavy groove. Riffs in threes against hammers in fours, then full speed.
  hammer: {
    bpm: 162, low: 35, scale: "minor", tone: "cold", order: ["A", "A", "A2", "B", "A", "C", "A2", "B"],
    parts: {
      A: { riff: ["0 0 . 0 0 . 0 0 . 0 0 . 1* . 0 0", "0 0 . 0 0 . 0 0 . 0 0 . 3* . 1* .", "0 0 . 0 0 . 0 0 . 0 0 . 1* . 0 0", "0 0 . 0 0 . 6* . . 5* . . 3* . 1* ."], drums: ["hammer", "hammer", "hammer", "fill"] },
      A2: { riff: ["0 0 0 0 1* . 0 0 0 0 3* . 0 0 1* .", "0 0 0 0 1* . 0 0 5* . 3* . 1* . 0 0", "0 0 0 0 1* . 0 0 0 0 3* . 0 0 1* .", "0 0 0 0 6* . 0 0 5* . 0 0 3* . 1* ."], drums: ["double", "double", "double", "roll"] },
      B: {
        riff: [ride(0), ride(8), ride(5), ride(7)], drums: ["double", "double", "double", "fill"],
        lead: ["12 . . . . . 14 . 15 . . . 14 . 12 .", "15 . . . . . 14 . 12 . . . 8 . 12 .", "17 . . . . . 15 . 12 . . . 8 . 12 .", "14 . . . . . 11 . 14 . . . 18 . 14 ."],
      },
      C: { riff: ["0* . . . 0 0 0 . 0* . . . 0 0 0 .", "0* . . . 0 0 0 . 6* . . . 5* . . .", "0* . . . 0 0 0 . 0* . . . 0 0 0 .", "8* . . . 7* . . . 6* . . . 0 0 0 0"], drums: ["hammer", "hammer", "hammer", "stop"] },
    },
  },

  // Neon Street: melodic speed metal with a synth running through it.
  neon: {
    bpm: 176, low: 42, scale: "minor", voice: "synth", order: ["A", "A", "B", "C", "B", "C", "D"],
    parts: {
      A: { riff: ["0 0 0 . 0 0 3* . 0 0 5* . 0 0 3* .", "0 0 0 . 0 0 7* . 0 0 5* . 3* . 2* .", "0 0 0 . 0 0 3* . 0 0 5* . 0 0 3* .", "8* . . . . . 8 8 10* . . . . . 10 10"], drums: ["drive", "drive", "drive", "fill"], synth: [[0, 3, 7, 12], [0, 3, 7, 12], [0, 3, 7, 12], [8, 12, 15, 10]] },
      B: {
        riff: [ride(8), ride(10), ride(0), ride(3)], drums: ["double", "double", "double", "double"], synth: [[8, 12, 15, 20], [10, 14, 17, 22], [0, 3, 7, 12], [3, 7, 10, 15]],
        lead: ["12 . . . 8 . . . 12 . 14 . 15 . 14 .", "14 . . . 10 . . . 14 . 15 . 17 . 15 .", "15 . . . 12 . . . 7 . 8 . 10 . 12 .", "10 . . . . . 7 . 10 . 12 . 10 . 7 ."],
      },
      C: {
        riff: [ride(8), ride(10), ride(5), ride(7)], drums: ["double", "double", "double", "roll"], synth: [[8, 12, 15, 20], [10, 14, 17, 22], [5, 8, 12, 17], [7, 11, 14, 19]],
        lead: ["20 . . . 19 . 15 . 12 . . . 15 . 19 .", "17 . . . 14 . 10 . 14 . 17 . 19 . 17 .", run(12, 8, 5, 8, 12, 8, 5, 8, 17, 12, 8, 12, 17, 12, 8, 12), run(14, 11, 7, 11, 14, 11, 7, 11, 19, 14, 11, 14, 19, 18, 14, 11)],
      },
      D: { riff: [hold(0), hold(8), hold(5), "7* . . . 7* . . . 7 7 7 7 7 7 7 7"], drums: ["half", "half", "half", "roll"], synth: [[0, 3, 7, 12], [8, 12, 15, 20], [5, 8, 12, 17], [7, 11, 14, 19]] },
    },
  },

  // Scrapyard: dirty punk metal, with bluesy riffs, a fuzz pedal and a cowbell.
  scrap: {
    bpm: 204, low: 36, scale: "minor", tone: "fuzz", order: ["A", "A", "B", "A", "C", "C", "D", "B"],
    parts: {
      A: { riff: ["0* . 0 0 3* . 0 0 5* . 6* . 5* . 3* .", "0* . 0 0 3* . 0 0 5* . 3* . 0 0 0 0", "0* . 0 0 3* . 0 0 5* . 6* . 5* . 3* .", "0* . 0 0 10* . 0 0 8* . 6* . 5* . 3* ."], drums: ["punk", "punk", "punk", "fill"] },
      B: { riff: ["0 . 0 . 3* . . 0 . 0 5' 6' 5' . 3' .", "0 . 0 . 3* . . 0 . 0 7' . 6' . 5' .", "0 . 0 . 3* . . 0 . 0 5' 6' 5' . 3' .", "10* . . . 8* . . . 6* . . . 5' . 3' ."], drums: ["stomp", "stomp", "stomp", "fill"] },
      C: {
        riff: [ride(3), ride(10), ride(0), ride(5)], drums: ["punk", "punk", "punk", "roll"],
        lead: ["15 . . 12 . . 10 . 7 . 10 . 12 . 10 .", "17 . . 14 . . 10 . 14 . 17 . 19 . 17 .", "15 . . 12 . . 7 . 10 . 12 . 15 . 17 .", "17 . . . 15 . 12 . 10 . 12 . 15 . 12 ."],
      },
      D: {
        riff: [chug(0), chug(0), chug(5), chug(7)], drums: ["punk", "punk", "punk", "roll"], solo: true,
        lead: [run(12, 15, 17, 18, 17, 15, 12, 10, 12, 15, 12, 10, 7, 10, 7, 5), run(7, 10, 12, 15, 12, 10, 12, 15, 17, 18, 19, 18, 17, 15, 12, 15), run(17, 12, 8, 12, 17, 12, 8, 12, 20, 17, 12, 17, 20, 17, 12, 17), run(19, 14, 10, 14, 19, 14, 10, 14, 22, 19, 14, 19, 22, 19, 17, 14)],
      },
    },
  },

  // The Cage: a dark ritual. Tribal drums, a choir and a bell under an eastern scale.
  ritual: {
    bpm: 158, low: 40, scale: "dark", keys: "choir", order: ["A", "A", "B", "C", "A2", "B", "D", "B"],
    parts: {
      A: { riff: ["0 . 0 0 1* . 0 0 4' . 1' . 0 0 0 0", "0 . 0 0 1* . 0 0 5' . 4' . 1' . 0 .", "0 . 0 0 1* . 0 0 4' . 1' . 0 0 0 0", "8' . 7' . 5' . 4' . 5' . 4' . 1' . 0 ."], drums: ["tribal", "tribal", "tribal", "fill"] },
      A2: {
        riff: ["0 . 0 0 1* . 0 0 4' . 1' . 0 0 0 0", "1 . 1 1 5* . 1 1 5* . 1 1 1 1 1 1", "0 . 0 0 1* . 0 0 4' . 1' . 0 0 0 0", "8' . 7' . 5' . 4' . 5' . 4' . 1' . 0 ."], drums: ["double", "double", "double", "roll"],
        lead: ["12 . 13 . 16 . 13 . 12 . 10 . 8 . 10 .", "13 . . . 12 . 13 . 17 . 16 . 13 . 12 .", "12 . 13 . 16 . 17 . 19 . 17 . 16 . 13 .", "20 . 19 . 17 . 16 . 17 . 16 . 13 . 12 ."],
      },
      B: {
        riff: [ride(0), ride(1), ride(5), "1* . 1 1 1 1 1 1 1* . 4' . 5' . 4' ."], drums: ["double", "double", "double", "fill"], pad: [[12, 16, 19], [13, 17, 20], [12, 17, 20], [13, 17, 20]],
        lead: ["16 . . . 17 . 16 . 13 . . . 12 . 13 .", "17 . . . 20 . 17 . 13 . . . 12 . 13 .", "20 . . . 17 . 16 . 17 . . . 12 . 17 .", "13 . . . 17 . 16 . 13 . 12 . 13 . . ."],
      },
      C: { riff: [hold(0), hold(1), hold(0), "4' . 5' . 4' . 1' . 0* . . . 0 0 0 0"], drums: ["doom", "doom", "doom", "tribal"], pad: [[12, 16, 19], [13, 17, 20], [12, 16, 19], [12, 16, 19]] },
      D: {
        riff: [ride(0), ride(1), ride(5), ride(0)], drums: ["double", "double", "double", "roll"], solo: true,
        lead: [sweep(4, 7, 12, 16), sweep(5, 8, 13, 17), sweep(5, 8, 12, 17), sweep(7, 12, 16, 19)],
      },
    },
  },

  // The Foundry: the boss. Industrial metal: machine riffs, anvils, a siren, and the fastest drums in the game.
  titan: {
    bpm: 212, low: 37, scale: "phrygian", tone: "cold", keys: "siren", order: ["A", "B", "A", "C", "D", "E", "B", "C"],
    parts: {
      A: { riff: ["0 0 0 - 0 0 0 - 0 0 - 0 0 - 1* .", "0 0 0 - 0 0 0 - 6* . 5* . 1* . 0 -", "0 0 0 - 0 0 0 - 0 0 - 0 0 - 1* .", "0 0 0 - 6* . . - 5* . . - 3* . 1* ."], drums: ["machine", "machine", "machine", "fill"] },
      B: {
        riff: [trem(0), trem(1), trem(6), trem(5)], drums: ["blast", "blast", "blast", "roll"], pad: [[0], [1], [6], [5]],
        lead: ["12 . . . . . . . 13 . . . . . . .", "13 . . . . . . . 17 . . . 13 . . .", "18 . . . . . . . 17 . . . 13 . . .", "17 . . . . . . . 15 . . . 12 . 13 ."],
      },
      C: { riff: ["0 0 0 0 6* . 0 0 5* . 0 0 1* . 0 0", "0 0 0 0 6* . 0 0 8* . 7* . 6* . 5* .", "0 0 0 0 6* . 0 0 5* . 0 0 1* . 0 0", "3* . 0 0 1* . 0 0 6* . 0 0 5* . 1* ."], drums: ["thrash", "thrash", "thrash", "roll"] },
      D: {
        riff: [chug(0), chug(1), chug(3), chug(7)], drums: ["double", "double", "double", "roll"], solo: true,
        lead: [sweep(0, 3, 7, 12), sweep(1, 5, 8, 13), sweep(3, 7, 10, 15), sweep(7, 10, 13, 19)],
      },
      E: { riff: ["0* . . . . . 0 0 0* . . . 1* . . .", "0* . . . . . 0 0 6* . . . 5* . . .", "0* . . . . . 0 0 0* . . . 1* . . .", "0 0 . 0 0 . 0 0 . 0 0 . 3* . 1* ."], drums: ["crush", "crush", "crush", "stop"], pad: [[0], [0], [0], [1]] },
    },
  },

  // Rush Mode: tuned low and relentless.
  heat: {
    bpm: 198, low: 38, scale: "minor", order: ["A", "A", "B", "A2", "C", "C", "D", "D2"],
    parts: {
      A: { riff: ["0 0 0 0 1* . 0 0 0 0 3* . 1* . 0 0", "0 0 0 0 1* . 0 0 0 0 6* . 5* . 1* .", "0 0 0 0 1* . 0 0 0 0 3* . 1* . 0 0", "0 0 0 0 8* . 7* . 6* . 5* . 3* . 1* ."], drums: ["thrash", "thrash", "thrash", "fill"] },
      A2: { riff: ["0 . 0 0 1* . 0 0 0 . 0 0 3* . 1* .", "0 . 0 0 6* . 0 0 0 . 0 0 5* . 1* .", "0 . 0 0 1* . 0 0 0 . 0 0 3* . 1* .", "0 0 0 0 0 0 0 0 6* . . . 5* . . ."], drums: ["double", "double", "double", "roll"] },
      B: {
        riff: [ride(0), ride(1), ride(3), ride(1)], drums: ["double", "double", "double", "double"],
        lead: ["12 . . . . . 13 . 12 . 8 . 7 . 8 .", "13 . . . . . 15 . 13 . 12 . 8 . 5 .", "15 . . . . . 17 . 15 . 12 . 10 . 7 .", "13 . . . 12 . . . 10 . . . 8 . 7 ."],
      },
      C: {
        riff: [chug(0), chug(8), chug(6), chug(7)], drums: ["thrash", "thrash", "double", "roll"], solo: true,
        lead: [run(12, 7, 3, 7, 12, 7, 3, 7, 15, 12, 7, 12, 15, 12, 7, 12), run(12, 8, 3, 8, 12, 8, 3, 8, 15, 12, 8, 12, 15, 12, 8, 12), run(13, 10, 6, 10, 13, 10, 6, 10, 18, 13, 10, 13, 18, 13, 10, 13), run(19, 18, 16, 13, 11, 13, 16, 13, 11, 10, 7, 10, 11, 13, 16, 18)],
      },
      D: { riff: ["0 . . 0 . . 0 . . 0 . . 1* . . .", "0 . . 0 . . 0 . . 0 . . 6* . 5* .", "0 . . 0 . . 0 . . 0 . . 1* . . .", "0 0 . 0 0 . 0 0 . 0 0 . 3* . 1* ."], drums: ["half", "half", "half", "stop"] },
      D2: { riff: ["0 0 0 0 0 0 0 0 0 0 0 0 1* . . .", "0 0 0 0 0 0 0 0 0 0 0 0 6* . 5* .", "0 0 0 0 0 0 0 0 0 0 0 0 1* . . .", "0* . . . 1* . . . 3* . . . 6* . 5* ."], drums: ["double", "double", "double", "roll"] },
    },
  },

  // Results: a victory lap in a major key.
  results: {
    bpm: 158, low: 45, scale: "major", order: ["A", "B", "A", "C"],
    parts: {
      A: { riff: ["0* . 0 0 0* . 0 0 5* . 5 5 7* . 7 7", "0* . 0 0 0* . 0 0 7* . 5* . 4' . 2' .", "0* . 0 0 0* . 0 0 5* . 5 5 7* . 7 7", "9* . . . 7* . . . 5* . . . 7* . . ."], drums: ["rock", "rock", "rock", "fill"] },
      B: {
        riff: [chug(0), chug(7), chug(9), chug(5)], drums: ["double", "double", "double", "fill"],
        lead: ["4 . . . 7 . . . 12 . . . 11 . 12 .", "14 . . . 11 . . . 7 . . . 9 . 11 .", "12 . . . 9 . . . 4 . . . 7 . 9 .", "9 . . . 12 . . . 14 . 12 . 11 . 9 ."],
      },
      C: {
        riff: [ride(5), ride(7), ride(0), ride(7)], drums: ["double", "double", "double", "roll"],
        lead: [run(5, 9, 12, 17, 12, 9, 5, 9, 12, 17, 12, 9, 5, 9, 12, 9), run(7, 11, 14, 19, 14, 11, 7, 11, 14, 19, 14, 11, 7, 11, 14, 11), "16 . . . 12 . . . 7 . 9 . 12 . 16 .", "14 . . . . . 12 . 11 . . . 7 . 11 ."],
      },
    },
  },
};

const KINDS = { "*": "chord", "'": "note", "+": "sixth", "%": "seventh" };
/** One line of music -> [{ step, len, fret, kind }] where kind is "mute", one of KINDS, or "lead". */
export function parseBar(line, lead = false) {
  const out = [];
  line.trim().split(/\s+/).forEach((token, step) => {
    const last = out[out.length - 1];
    if (token === ".") {
      if (last && !last.closed) last.len += 1;
    } else if (token === "-") {
      if (last) last.closed = true;
    } else {
      const kind = lead ? "lead" : KINDS[token.at(-1)] || "mute";
      out.push({ step, len: 1, fret: parseInt(token, 10), kind });
    }
  });
  return out;
}

export const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10], dark: [0, 1, 4, 5, 7, 8, 10],
};
/** The second lead guitar plays a third above, staying inside the key. */
export function thirdAbove(fret, scale) {
  const s = SCALES[scale];
  const pitch = ((fret % 12) + 12) % 12;
  let i = s.indexOf(pitch);
  // Notes borrowed from outside the key get a plain minor third.
  if (i < 0) return fret + 3;
  i += 2;
  return fret - pitch + s[i % 7] + (i >= 7 ? 12 : 0);
}
