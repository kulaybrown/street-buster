import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { PNG } from "pngjs";
import { CARS, FRONT_CARS, carView } from "../src/game/data/cars.js";
import { EFFECTS } from "../src/game/data/effects.js";
import { FIGHTERS } from "../src/game/data/fighters.js";
import { CELL_H, CELL_W, FRAME_INDEX, FRAME_NAMES, LOOPS, MOVES, SHEET_COLS, loop, strip } from "../src/game/data/frames.js";
import { SKILLS } from "../src/game/data/skills.js";
import { BEATS, SCALES, SONGS, parseBar, stepsOf } from "../src/game/data/songs.js";
import { RUSH, STAGES } from "../src/game/data/stages.js";
import { IMPACT_NAMES, RATE, renderImpact } from "../src/game/engine/impacts.js";

const art = (name) => new URL(`../public/art/${name}.png`, import.meta.url);
const scripts = readFileSync(new URL("../src/game/skills.js", import.meta.url), "utf8");

test("every fighter has skills, scripts, icons and a full sprite sheet", () => {
  for (const f of Object.values(FIGHTERS)) {
    const sheet = PNG.sync.read(readFileSync(art(`fighters/${f.id}`)));
    assert.equal(sheet.width, CELL_W * SHEET_COLS, f.id);
    assert.ok(sheet.height >= CELL_H * Math.ceil(FRAME_NAMES.length / SHEET_COLS), f.id);
    assert.equal(new Set(f.skills).size, 4, `${f.id} has four skills`);
    assert.equal(f.skills.filter((s) => SKILLS[s].price === 0).length, 2, `${f.id} starts with two free skills`);
    for (const id of [...f.skills, f.superId]) assert.match(scripts, new RegExp(`\\* ${id}\\(w, f\\)`), id);
    for (const id of f.skills) assert.ok(existsSync(art(`icons/${id}`)), id);
  }
});

test("skill effects are drawn, and only known ones are used", () => {
  for (const [name, { w, h, frames }] of Object.entries(EFFECTS)) {
    const sheet = PNG.sync.read(readFileSync(art(`effects/${name}`)));
    assert.deepEqual([sheet.width, sheet.height], [w * frames, h], name);
  }
  for (const [, name] of scripts.matchAll(/drawEffect\(ctx, "(\w+)"/g)) assert.ok(EFFECTS[name], name);
});

test("stages have art and reachable star targets", () => {
  for (const s of STAGES) for (const layer of ["near", "far"]) assert.ok(existsSync(art(`backgrounds/${s.bg}_${layer}`)), `${s.id} ${layer}`);
  for (const s of [...STAGES, RUSH]) assert.ok(s.par[0] > 0 && s.par[0] < s.par[1], s.id);
});

test("every car has a full damage sheet and parts inside it", () => {
  const views = [...Object.keys(CARS).map((id) => [id, "side"]), ...FRONT_CARS.map((id) => [id, "front"])];
  for (const [id, view] of views) {
    const v = carView(id, view);
    const sheet = PNG.sync.read(readFileSync(art(v.sheet)));
    assert.deepEqual([sheet.width, sheet.height], [v.w * 9, v.h * 3], `${id} ${view}`);
    for (const [x0, y0, x1, y1] of Object.values(v.boxes)) assert.ok(x0 >= 0 && x1 <= v.w && x0 < x1 && y0 < y1, `${id} ${view}`);
    assert.ok(v.roof < v.step && v.step < v.ground, `${id} ${view} floors`);
  }
});

test("director only uses cars that exist", () => {
  const source = readFileSync(new URL("../src/game/director.js", import.meta.url), "utf8");
  for (const [, id, front] of source.matchAll(/new Car\(w, \{ model: "(\w+)"(, view: "front")?/g)) assert.ok(front ? FRONT_CARS.includes(id) : CARS[id], id);
});

test("every move is drawn, and the frames that skills ask for exist", () => {
  for (const name of Object.keys(MOVES)) for (const [frame, ticks] of strip(name)) assert.ok(frame in FRAME_INDEX && ticks > 0, frame);
  for (const name of Object.keys(LOOPS)) for (const frame of loop(name)) assert.ok(frame in FRAME_INDEX, frame);
  for (const [, frame] of scripts.matchAll(/\bframe(?: = |: |\()"(\w+)"/g)) assert.ok(frame in FRAME_INDEX, frame);
  for (const [, list] of scripts.matchAll(/f\.sheet, pick\(\[([^\]]+)\]/g)) for (const frame of JSON.parse(`[${list}]`)) assert.ok(frame in FRAME_INDEX, frame);
});

test("every stage has its own song", () => {
  const songs = [...STAGES, RUSH].map((s) => s.music);
  for (const name of songs) assert.ok(SONGS[name], name);
  assert.equal(new Set([...songs, "title", "results"]).size, songs.length + 2);
});

test("songs are fast, complete, in time and in tune", () => {
  for (const [name, song] of Object.entries(SONGS)) {
    const steps = stepsOf(song);
    assert.ok(song.bpm >= 150, name);
    for (const id of song.order) assert.ok(song.parts[id], `${name} ${id}`);
    for (const [id, part] of Object.entries(song.parts)) {
      for (const lines of [part.riff, part.lead || part.riff]) {
        assert.equal(lines.length, 4, `${name} ${id} bars`);
        for (const line of lines) {
          assert.equal(line.trim().split(/\s+/).length, steps, `${name} ${id}: ${line}`);
          assert.ok(parseBar(line).every((n) => Number.isFinite(n.fret)), line);
        }
      }
      assert.equal(part.drums.length, 4);
      for (const beat of part.drums) for (const line of Object.values(BEATS[beat])) assert.ok(line === "r" || line.length === steps, `${name} ${id}: ${beat}`);
      if (part.pad) assert.ok(part.pad.length === 4 && song.keys, `${name} ${id} pad`);
      // A few borrowed notes are fine, a wrong scale is not.
      const lead = (part.lead || []).flatMap((line) => parseBar(line, true));
      const outside = lead.filter((n) => !SCALES[song.scale].includes(n.fret % 12));
      assert.ok(outside.length <= lead.length * 0.35, `${name} ${id}: ${outside.length} of ${lead.length} notes out of key`);
    }
  }
});

test("every sound the game asks for exists", () => {
  const src = new URL("../src/", import.meta.url);
  const read = (file) => readFileSync(new URL(file.replaceAll("\\", "/"), src), "utf8");
  const drawn = [...read("game/engine/audio.js").split("const SFX = {")[1].matchAll(/^ {2}(\w+)[:(]/gm)].map(([, name]) => name);
  const known = new Set([...IMPACT_NAMES, ...drawn]);
  for (const file of readdirSync(src, { recursive: true }).filter((f) => /\.jsx?$/.test(f))) {
    for (const [, name] of read(file).matchAll(/\bsfx\("(\w+)"/g)) assert.ok(known.has(name), `${file}: ${name}`);
  }
  const materials = [...read("game/targets/base.js").matchAll(/hit: "(\w+)", smash: \[([^\]]+)\]/g)];
  assert.equal(materials.length, 6);
  for (const [, hit, smash] of materials) for (const name of [hit, ...smash.match(/\w+/g)]) assert.ok(known.has(name), `material sound: ${name}`);
});

test("impact sounds are clean, loud enough and fade to silence", () => {
  for (const name of IMPACT_NAMES) {
    for (const take of renderImpact(name)) {
      const peak = take.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
      assert.ok(peak > 0.9 && peak <= 0.951, `${name} peak ${peak}`);
      assert.ok(Math.abs(take.at(-1)) < 0.01, `${name} ends with a click`);
      assert.ok(take.length < RATE, `${name} is too long`);
    }
  }
});

test("every skill has a voice line", () => {
  for (const id of Object.keys(SKILLS)) assert.ok(statSync(new URL(`../public/voice/skills/${id}.mp3`, import.meta.url)).size > 3000, id);
});
