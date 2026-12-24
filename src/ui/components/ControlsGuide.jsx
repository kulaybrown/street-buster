import { artUrl } from "../../game/engine/assets";
import { PAD_LABELS } from "../../platform/pad";
import { usePad } from "../hooks";
import { FighterSprite } from "./FighterSprite";
import { PadIcon } from "./PadIcon";
import { StickFace } from "./TouchControls";

const Stick = ({ to }) => <span className={`stick mini-stick lit on to-${to}`}><StickFace /></span>;
const Round = ({ name }) => <span className={`key mini-key ${name}-key`}><PadIcon name={name} /></span>;
const Or = () => <em>or</em>;

const SHAPES = { 0: <path d="M4 4 16 16M16 4 4 16" />, 1: <circle cx="10" cy="10" r="6.5" />, 2: <path d="M4 4h12v12H4z" />, 3: <path d="M10 3.5 17 16H3z" /> };
/** A button on a controller, by its number: round for the four on the right, with PlayStation's shapes, flat for the ones on top. */
const PadButton = ({ n, brand }) => (
  <span className={`pad-button ${n > 3 ? "top" : ""} ${brand} n${n}`}>{brand === "playstation" && SHAPES[n] ? <svg viewBox="0 0 20 20" role="img" aria-label={PAD_LABELS[brand][n]}>{SHAPES[n]}</svg> : PAD_LABELS[brand][n]}</span>
);

/** One row per move: what to press, what it is called, what it does in plain words, and which animation shows it. `pad` lists controller buttons. */
const MOVES = [
  { name: "WALK", demo: "walk", touch: <><Stick to="left" /><Stick to="right" /></>, tap: "Slide the stick left or right.", keys: [["←", "→"], ["A", "D"]], press: "Hold it to keep walking.", lean: "Push the left stick left or right." },
  { name: "JUMP", demo: "jump", touch: <><Round name="jump" /><Or /><Stick to="up" /></>, tap: "Tap JUMP, or push the stick up.", keys: [["↑"], ["W"]], press: "Hold it to jump higher.", pad: [0] },
  { name: "DUCK", demo: "duck", touch: <Stick to="down" />, tap: "Pull the stick down. Punch from here for an uppercut.", keys: [["↓"], ["S"]], press: "Punch from here for an uppercut.", lean: "Pull down. Punch for an uppercut!" },
  { name: "PUNCH", demo: "punch", touch: <Round name="punch" />, tap: "Tap it fast, or just hold it.", keys: [["Z"], ["J"]], press: "Tap it again and again.", pad: [2] },
  { name: "KICK", demo: "kick", touch: <Round name="kick" />, tap: "Slower than a punch, but it hits harder.", keys: [["X"], ["K"]], press: "Slower than a punch, but it hits harder.", pad: [1] },
  { name: "DASH", demo: "dash", touch: <Round name="dash" />, tap: "Zoom forward. Nothing can hurt you while you dash.", keys: [["SHIFT"]], press: "Zoom forward. Nothing can hurt you while you dash.", pad: [6, "or", 7] },
  { name: "SKILLS", demo: "skill", touch: "skills", tap: "Your two big moves. The number is how long to wait.", keys: [["C", "V"], ["U", "I"]], press: "Your two big moves. The number is how long to wait.", pad: [4, 5] },
  { name: "SUPER", demo: "super", touch: <Round name="super" />, tap: "Smash things to fill its ring. When it glows, tap it!", keys: [["SPACE"], ["L"]], press: "Smash things to fill the bar. When it's full, press it!", pad: [3] },
];

const Skills = ({ ids }) => ids.map((id) => <span key={id} className="key mini-key skill-key ready"><img className="pixel" src={artUrl(`icons/${id}`)} alt="" /></span>);
const Keycaps = ({ sets }) => sets.map((set, i) => <span key={set[0]} className="caps">{i > 0 && <Or />}{set.map((k) => <kbd key={k}>{k}</kbd>)}</span>);

/** What to press for a move, with whatever the player is holding. */
function Press({ move, save, touch, brand }) {
  if (brand && move.pad) return move.pad.map((n) => (n === "or" ? <Or key={n} /> : <PadButton key={n} n={n} brand={brand} />));
  if (!touch && !brand) return <Keycaps sets={move.keys} />;
  return move.touch === "skills" ? <Skills ids={save.loadouts[save.fighter]} /> : move.touch;
}

/** Every control as a picture, a word and a little fighter doing it: for keys, fingers or the controller in use. `brief` leaves out the sentences. */
export function ControlsGuide({ save, touch, brief = false }) {
  const brand = usePad();
  return (
    <ul className={`guide ${brief ? "brief" : ""} ${touch || brand ? "for-touch" : ""}`}>
      {MOVES.map((m) => (
        <li key={m.name}>
          <span className="guide-press"><Press move={m} save={save} touch={touch} brand={brand} /></span>
          <span className="guide-text"><b>{m.name}</b>{!brief && <span>{brand ? m.lean || m.press : touch ? m.tap : m.press}</span>}</span>
          <FighterSprite id={save.fighter} mode={m.demo} w={72} h={72} className="guide-demo" />
        </li>
      ))}
    </ul>
  );
}
