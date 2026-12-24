import { useEffect, useRef, useState } from "react";
import { platform } from "@platform";
import { artUrl } from "../../game/engine/assets";
import { audio } from "../../game/engine/audio";
import { pick } from "../../game/engine/util";
import { View } from "../../game/engine/view";
import { World } from "../../game/world";
import { Bot } from "../../game/bot";
import { FIGHTERS, FIGHTER_IDS } from "../../game/data/fighters";
import { RUSH } from "../../game/data/stages";
import { usePadPress } from "../hooks";

/** Attract mode: a real match played by the bot, running behind the logo. */
function Demo() {
  const canvas = useRef(null);
  const box = useRef(null);
  useEffect(() => {
    const host = box.current;
    const view = new View(canvas.current);
    const bot = new Bot();
    let world;
    const begin = () => {
      const id = pick(FIGHTER_IDS);
      world = new World({ view, stage: { ...RUSH, time: 40 }, fighterId: id, loadout: FIGHTERS[id].skills.slice(0, 2), upgrades: { rage: 5 }, onEnd: () => begin() });
      world.fx.text = () => {}; // no damage numbers behind the logo
      world.phaseT = 1.8;
      world.fighter.x = 70;
      world.saidReady = true;
      world.fighter.rage = 55;
    };
    begin();
    const fit = () => view.resize(host.clientWidth, host.clientHeight, window.devicePixelRatio || 1);
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    fit();
    // The demo must stay silent; only menus and real matches make noise.
    const quiet = (fn) => {
      audio.muted = true;
      try {
        fn();
      } finally {
        audio.muted = false;
        audio.hurry = false;
      }
    };
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      acc = Math.min(acc + now - last, 80);
      last = now;
      if (platform.asleep) return;
      while (acc >= 1000 / 60) {
        acc -= 1000 / 60;
        quiet(() => {
          bot.step(world);
          world.step(bot);
        });
      }
      world.draw();
      view.hud.ctx.clearRect(0, 0, view.w, view.h);
      view.present();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);
  return <div className="title-demo" ref={box}><canvas ref={canvas} /></div>;
}

export function TitleScreen({ go }) {
  const [leaving, setLeaving] = useState(false);
  const begin = useRef(null);
  usePadPress(() => begin.current?.({ type: "pad" }));
  useEffect(() => {
    const start = (e) => {
      if (e.type === "keydown" && (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || /^F\d+$/.test(e.key))) return;
      audio.unlock();
      audio.sfx("go");
      audio.say("bonusGame", { delay: 0.2 });
      setLeaving(true);
      window.setTimeout(() => go("menu"), 420);
      window.removeEventListener("keydown", start);
      window.removeEventListener("pointerup", start);
      begin.current = null;
    };
    begin.current = start;
    window.addEventListener("keydown", start);
    window.addEventListener("pointerup", start);
    return () => {
      window.removeEventListener("keydown", start);
      window.removeEventListener("pointerup", start);
    };
  }, [go]);
  return (
    <main className={`title ${leaving ? "leaving" : ""}`}>
      <Demo />
      <div className="title-shade" />
      <div className="title-front">
        <h1><img className="pixel logo" src={artUrl("ui/logo")} alt="Bonus Game" /></h1>
        <p className="tag">THE WHOLE GAME IS THE BONUS STAGE</p>
        <button type="button" className="press">PRESS START</button>
      </div>
    </main>
  );
}
