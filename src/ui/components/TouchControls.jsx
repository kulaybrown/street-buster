import { useEffect, useRef, useState } from "react";
import { artUrl } from "../../game/engine/assets";
import { audio } from "../../game/engine/audio";
import { readStick } from "../../game/engine/stick";
import { clamp } from "../../game/engine/util";
import { SKILLS } from "../../game/data/skills";
import { PadIcon } from "./PadIcon";

const KNOB_REACH = 0.62; // how far the knob travels, as a part of the ring's radius
const LEASH = 1.15; // a thumb further out than this pulls the ring along

/**
 * The joystick. It waits in the corner; a thumb that lands anywhere else in its half of the screen brings it there.
 * It moves by CSS variables, without React, because a thumb moves on every frame.
 */
function Stick({ game }) {
  const zone = useRef(null);
  const ring = useRef(null);
  const hold = useRef(null); // the thumb: its pointer id, the ring's centre and home, and the directions it gives

  const show = (vars) => {
    for (const [name, value] of Object.entries(vars)) ring.current?.style.setProperty(`--${name}`, value);
  };
  const steer = (e) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    let dx = e.clientX - h.x;
    let dy = e.clientY - h.y;
    const far = Math.hypot(dx, dy);
    const leash = h.r * LEASH;
    if (far > leash) {
      h.x = clamp(h.x + dx * (1 - leash / far), h.area.left + h.r, h.area.right - h.r);
      h.y = clamp(h.y + dy * (1 - leash / far), h.area.top + h.r, h.area.bottom - h.r);
      dx = e.clientX - h.x;
      dy = e.clientY - h.y;
    }
    const reach = h.r * KNOB_REACH;
    const { dirs, push } = readStick(dx / reach, dy / reach, h.dirs);
    h.dirs = dirs;
    game.current?.input.setStick(dirs, push);
    const k = Math.min(1, reach / (Math.hypot(dx, dy) || 1));
    show({ x: `${h.x - h.homeX}px`, y: `${h.y - h.homeY}px`, kx: `${dx * k}px`, ky: `${dy * k}px`, turn: `${Math.atan2(dx, -dy)}rad` });
    ring.current.classList.toggle("lit", dirs.length > 0);
  };
  const grab = (e) => {
    if (hold.current) return;
    e.preventDefault();
    audio.unlock();
    const area = zone.current.getBoundingClientRect();
    const r = ring.current.offsetWidth / 2;
    const homeX = area.left + ring.current.offsetLeft + r;
    const homeY = area.top + ring.current.offsetTop + r;
    // A thumb on the waiting ring steers at once, like a pad. Anywhere else, the ring comes to the thumb.
    const onRing = Math.hypot(e.clientX - homeX, e.clientY - homeY) < r;
    hold.current = {
      id: e.pointerId, r, area, homeX, homeY, dirs: [],
      x: onRing ? homeX : clamp(e.clientX, area.left + r, area.right - r),
      y: onRing ? homeY : clamp(e.clientY, area.top + r, area.bottom - r),
    };
    zone.current.setPointerCapture(e.pointerId);
    ring.current.classList.add("on");
    steer(e);
  };
  const letGo = (e) => {
    if (hold.current?.id !== e.pointerId) return;
    hold.current = null;
    game.current?.input.setStick([], 1);
    ring.current?.classList.remove("on", "lit");
    show({ x: "0px", y: "0px", kx: "0px", ky: "0px" });
  };
  return (
    <div
      ref={zone} className="stick-zone" role="group" aria-label="Joystick: move, jump and crouch"
      onPointerDown={grab} onPointerMove={steer} onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo} onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={ring} className="stick"><StickFace /></div>
    </div>
  );
}

export const StickFace = () => (
  <>
    <i className="beam" />
    {["up", "right", "down", "left"].map((d) => <i key={d} className={`tick ${d}`} />)}
    <i className="knob" />
  </>
);

const GLIDE = ["punch", "kick", "up"]; // a thumb can roll from one of these to another without lifting

/** The round buttons. One handler for all of them, so near misses still count and every finger is followed on its own. */
function Keys({ game }) {
  const root = useRef(null);
  const fingers = useRef(new Map()); // pointer id -> action
  const [down, setDown] = useState([]);
  const [snap, setSnap] = useState({ skills: [], rage: 0 });
  useEffect(() => {
    const read = () => game.current && setSnap(game.current.snapshot());
    read();
    const timer = window.setInterval(read, 100);
    return () => window.clearInterval(timer);
  }, [game]);

  /** The nearest button, if the finger is within `slack` times its radius. */
  const find = (e, slack) => {
    let best = null;
    let bestD = slack;
    for (const el of root.current.children) {
      const b = el.getBoundingClientRect();
      const d = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) / (b.width / 2);
      if (d < bestD) {
        bestD = d;
        best = el.dataset.action;
      }
    }
    return best;
  };
  const set = (id, action) => {
    const input = game.current?.input;
    const before = fingers.current.get(id);
    if (before === action) return;
    if (action) fingers.current.set(id, action);
    else fingers.current.delete(id);
    const held = [...fingers.current.values()];
    if (before && !held.includes(before)) input?.release("touch", before);
    if (action) input?.press("touch", action);
    setDown(held);
  };
  const lift = (e) => set(e.pointerId, null);
  const key = (action, label, className, children, style) => (
    <button key={action} type="button" tabIndex={-1} data-action={action} aria-label={label} style={style} className={`key ${className} ${down.includes(action) ? "down" : ""}`}>{children}</button>
  );
  return (
    <div
      ref={root} className="keys"
      onPointerDown={(e) => {
        e.preventDefault();
        const action = find(e, 1.35);
        if (!action) return;
        audio.unlock();
        root.current.setPointerCapture(e.pointerId);
        set(e.pointerId, action);
      }}
      onPointerMove={(e) => {
        if (!GLIDE.includes(fingers.current.get(e.pointerId))) return;
        const action = find(e, 1);
        if (GLIDE.includes(action)) set(e.pointerId, action);
      }}
      onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift} onContextMenu={(e) => e.preventDefault()}
    >
      {key("punch", "Punch", "punch-key", <><PadIcon name="punch" /><small>PUNCH</small></>)}
      {key("kick", "Kick", "kick-key", <><PadIcon name="kick" /><small>KICK</small></>)}
      {key("up", "Jump", "jump-key", <><PadIcon name="jump" /><small>JUMP</small></>)}
      {key("dash", "Dash", "dash-key", <><PadIcon name="dash" /><small>DASH</small></>)}
      {snap.skills.map((s, i) => key(`skill${i + 1}`, SKILLS[s.id].name, `skill-key s${i + 1} ${s.left > 0 ? "cooling" : "ready"}`, (
        <><img className="pixel" src={artUrl(`icons/${s.id}`)} alt="" draggable="false" />{s.left > 0 && <span>{Math.ceil(s.left)}</span>}</>
      ), { "--cd": s.left / SKILLS[s.id].cd }))}
      {key("super", "Super", `super-key ${snap.rage >= 100 ? "full" : ""}`, <><PadIcon name="super" /><small>SUPER</small></>, { "--rage": Math.min(1, snap.rage / 100) })}
    </div>
  );
}

export function TouchControls({ game, onPause }) {
  return (
    <div className="touch">
      <Stick game={game} />
      <Keys game={game} />
      <button type="button" className="key pause-key" aria-label="Pause" onClick={onPause}><PadIcon name="pause" /></button>
    </div>
  );
}

/** How much of the picture lies under the controls, in CSS pixels. In portrait they sit below it, so nothing does. */
export function measureCover(screen, view) {
  const box = view.getBoundingClientRect();
  const part = (selector) => screen.querySelector(selector)?.getBoundingClientRect();
  const over = (r) => r && r.top < box.bottom - 8 && r.bottom > box.top;
  const [stick, keys, pause] = [".stick", ".keys", ".pause-key"].map(part);
  return {
    left: over(stick) ? stick.right - box.left + stick.width * 0.3 : 0, // the ring also wanders a little
    right: over(keys) ? box.right - keys.left : 0,
    hudLeft: over(stick) ? parseFloat(window.getComputedStyle(screen.querySelector(".touch")).paddingLeft) : 0,
    hudRight: over(pause) ? box.right - pause.left : 0,
  };
}
