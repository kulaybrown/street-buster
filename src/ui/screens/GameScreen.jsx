import { useEffect, useRef, useState } from "react";
import { artUrl } from "../../game/engine/assets";
import { audio } from "../../game/engine/audio";
import { createGame } from "../../game/game";
import { Btn } from "../components/bits";
import { ControlsGuide } from "../components/ControlsGuide";
import { TouchControls, measureCover } from "../components/TouchControls";
import { useMedia, useMenuNav, usePad } from "../hooks";

function Pause({ stage, onResume, onRetry, onControls, onQuit }) {
  const nav = useMenuNav(onResume);
  return (
    <div className="pause" ref={nav} role="dialog" aria-label="Paused">
      <div className="panel">
        <h2>PAUSED</h2>
        <p className="tip">{stage.tip}</p>
        <Btn kind="hot" autoFocus onClick={onResume}>RESUME</Btn>
        <Btn onClick={onRetry}>RESTART</Btn>
        <Btn onClick={onControls}>CONTROLS</Btn>
        <Btn sound="back" onClick={onQuit}>QUIT</Btn>
      </div>
    </div>
  );
}

function Controls({ save, touch, title, button, onClose }) {
  const nav = useMenuNav(onClose);
  return (
    <div className="pause" ref={nav} role="dialog" aria-label="Controls">
      <div className="panel wide">
        <h2>{title}</h2>
        <ControlsGuide save={save} touch={touch} brief />
        <Btn kind="hot" autoFocus onClick={onClose}>{button}</Btn>
      </div>
    </div>
  );
}

export function GameScreen({ save, setSave, stage, onEnd, onRetry, onQuit }) {
  const canvas = useRef(null);
  const box = useRef(null);
  const screen = useRef(null);
  const game = useRef(null);
  const [paused, setPaused] = useState(false);
  const [help, setHelp] = useState(!save.seenHelp);
  const [guide, setGuide] = useState(false);
  const fingers = useMedia("(pointer: coarse)");
  const pad = usePad();
  const touch = fingers && !pad; // a phone with a controller doesn't need buttons on its screen, until a finger comes back
  const done = useRef(onEnd);
  done.current = onEnd;

  useEffect(() => {
    const best = stage.endless ? save.rush.best : save.stages[stage.id]?.best || 0;
    // React empties its refs a moment before the game stops, and the game may still measure once in between.
    const main = screen.current;
    const view = box.current;
    game.current = createGame({
      canvas: canvas.current, container: view, stage, fighterId: save.fighter, loadout: save.loadouts[save.fighter], upgrades: save.upgrades,
      best, touch, cover: () => measureCover(main, view), vibration: save.settings.vibration, onEnd: (r) => done.current(r), onPause: setPaused,
    });
    if (!save.seenHelp) game.current.setPaused(true);
    return () => {
      game.current.destroy();
      game.current = null;
    };
    // A run is created once per mount; the parent remounts this screen to restart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => game.current?.setTouch(touch), [touch]);

  const resume = () => {
    audio.unlock();
    game.current.setPaused(false);
  };
  return (
    <main className={`game ${touch ? "is-touch" : ""}`} ref={screen}>
      {touch && <img className="pixel game-logo" src={artUrl("ui/logo")} alt="" />}
      <div className="view" ref={box}><canvas ref={canvas} aria-label={`${stage.name}: ${stage.goal}`} /></div>
      {touch && <TouchControls game={game} onPause={() => game.current.setPaused(true)} />}
      {help && <Controls save={save} touch={touch} title="READY TO SMASH?" button="LET ME AT IT" onClose={() => {
        setHelp(false);
        setSave({ ...save, seenHelp: true });
        resume();
      }} />}
      {paused && guide && <Controls save={save} touch={touch} title="CONTROLS" button="GOT IT" onClose={() => setGuide(false)} />}
      {paused && !help && !guide && <Pause stage={stage} onControls={() => setGuide(true)} onResume={resume} onRetry={onRetry} onQuit={onQuit} />}
    </main>
  );
}
