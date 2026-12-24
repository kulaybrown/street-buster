import { useEffect, useRef, useState } from "react";
import { artUrl, drawFighterFrame, hasImg, img } from "../../game/engine/assets";
import { audio } from "../../game/engine/audio";
import { TIPS } from "../../game/data/tips";
import { pick } from "../../game/engine/util";
import { loop, strip } from "../../game/data/frames.js";
import { FIGHTERS } from "../../game/data/fighters";
import { StickFace } from "../components/TouchControls";
import { usePadPress } from "../hooks";

const W = 240;
const H = 78;
const GOAL = W - 34; // where the crate stands
const RUN = loop("walk");
const HIT = strip("haymaker").map(([name]) => name);
const FILL = 1.25; // seconds the bar needs at least, so there is something to see
const SMASH = 0.55; // seconds for the punch at the end

/** The loading bar: a fighter runs along it as things load, and smashes the crate at its end when everything is ready. */
function Track({ id, progress, onDone }) {
  const ref = useRef(null);
  const [percent, setPercent] = useState(0);
  const live = useRef({});
  live.current = { progress, onDone };
  useEffect(() => {
    const ctx = ref.current.getContext("2d");
    const bits = Array.from({ length: 16 }, (_, i) => ({ vx: 20 + ((i * 37) % 60), vy: -60 - ((i * 53) % 90), c: ["#8a5a2c", "#b98544", "#5c3a1c"][i % 3], s: 2 + (i % 3) }));
    let shown = 0;
    let end = 0;
    let done = false;
    let last = performance.now();
    let raf = 0;
    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      shown = Math.min(live.current.progress, shown + dt / FILL);
      setPercent(Math.round(shown * 100));
      if (shown >= 1) end += dt;
      const x = 24 + shown * (GOAL - 24 - 36);
      const broken = end > 0.17;
      ctx.clearRect(0, 0, W, H);
      const sheet = `fighters/${id}`;
      if (hasImg("targets/crate_wood") && !broken) ctx.drawImage(img("targets/crate_wood"), GOAL - 15, H - 31);
      if (broken) {
        const t = end - 0.17;
        for (const b of bits) {
          ctx.fillStyle = b.c;
          ctx.fillRect(Math.round(GOAL + b.vx * t * 0.7 - 6), Math.round(Math.min(H - 3, H - 18 + b.vy * t + 260 * t * t)), b.s * 2, b.s);
        }
      }
      if (hasImg(sheet)) drawFighterFrame(ctx, img(sheet), end ? HIT[Math.min(HIT.length - 1, Math.floor(end * 32))] : RUN[Math.floor(now / 65) % RUN.length], Math.round(x), H - 1, 1);
      if (end > SMASH && !done) {
        done = true;
        live.current.onDone();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [id]);
  return (
    <div className="track" role="progressbar" aria-label="Loading" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <canvas ref={ref} width={W} height={H} className="pixel" />
      <div className="boot-bar"><i style={{ width: `${percent}%` }} /></div>
      <p>LOADING {percent}%</p>
    </div>
  );
}

/** The first round button or joystick a browser ever draws can hold it up for a second. This lets that happen here, unseen, instead of in a fight. */
const WarmUp = () => (
  <div className="warm-up" aria-hidden="true">
    <span className="stick mini-stick lit on to-left"><StickFace /></span>
    <span className="key mini-key punch-key" /><span className="key mini-key super-key full" /><span className="key mini-key skill-key ready" /><span className="key mini-key skill-key cooling" />
    <span className="pad-button" /><span className="pad-button top" />
  </div>
);

const Tip = ({ text }) => <p className="load-tip"><b>TIP</b> {text}</p>;

/** Shown while the art loads, before the title. `children` replaces the bar when something went wrong. */
export function BootScreen({ progress, onDone, children }) {
  const [tip] = useState(() => pick(TIPS));
  return (
    <div className="boot">
      <WarmUp />
      <img className="pixel boot-logo" src={artUrl("ui/logo")} alt="Bonus Game" />
      {children || <><Track id="buster" progress={progress} onDone={onDone} /><Tip text={tip[1]} /></>}
    </div>
  );
}

/** Shown before a stage, while the fighter's own voice lines load. A press skips it as soon as they are there. */
export function StageLoading({ stage, number, fighter, loadout, onDone }) {
  const [ready, setReady] = useState(0);
  useEffect(() => {
    let current = true;
    const voices = [...loadout, FIGHTERS[fighter].superId];
    let done = 0;
    const step = () => {
      done += 1;
      if (current) setReady(done / voices.length);
    };
    // A shout that can't be loaded, or takes too long, must not keep anyone from playing.
    for (const id of voices) Promise.race([audio.voiceReady(id), new Promise((resolve) => setTimeout(resolve, 4000))]).then(step);
    return () => {
      current = false;
    };
  }, [fighter, loadout]);
  usePadPress(() => ready >= 1 && onDone());
  useEffect(() => {
    if (ready < 1) return undefined;
    const skip = (e) => !e.repeat && onDone();
    window.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);
    return () => {
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
    };
  }, [ready, onDone]);
  return (
    <div className="boot stage-loading" style={{ "--scene": `url(${artUrl(`backgrounds/${stage.bg || "alley"}_near`)})` }}>
      <div className="load-title">
        <p>{stage.endless ? "ENDLESS" : stage.boss ? "FINAL STAGE" : `STAGE ${number}`}</p>
        <h1>{stage.name}</h1>
        <p className="goal">{stage.goal}</p>
      </div>
      <Track id={fighter} progress={ready} onDone={onDone} />
      <Tip text={stage.tip} />
    </div>
  );
}
