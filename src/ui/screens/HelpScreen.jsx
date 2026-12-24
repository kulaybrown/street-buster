import { TIPS } from "../../game/data/tips";
import { Btn } from "../components/bits";
import { ControlsGuide } from "../components/ControlsGuide";
import { useMedia, useMenuNav } from "../hooks";

export function HelpScreen({ save, go }) {
  const nav = useMenuNav(() => go("menu"));
  const touch = useMedia("(pointer: coarse)");
  return (
    <main className="screen help" ref={nav}>
      <h1>HOW TO PLAY</h1>
      <div className="help-body">
        <section className="panel"><h2>CONTROLS</h2><ControlsGuide save={save} touch={touch} /></section>
        <section className="panel"><h2>SMASH BETTER</h2><ul>{TIPS.map(([a, b]) => <li key={a}><b>{a}:</b> {b}</li>)}</ul></section>
      </div>
      <Btn kind="hot" sound="back" autoFocus onClick={() => go("menu")}>GOT IT</Btn>
    </main>
  );
}
