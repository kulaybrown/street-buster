import { useState } from "react";
import { platform } from "@platform";
import { audio } from "../../game/engine/audio";
import { newSave } from "../../save";
import { Btn } from "../components/bits";
import { ControlsGuide } from "../components/ControlsGuide";
import { PAD_LABELS } from "../../platform/pad";
import { useMedia, useMenuNav, usePad } from "../hooks";

export function SettingsScreen({ save, setSave, go }) {
  const nav = useMenuNav(() => go("menu"));
  const touch = useMedia("(pointer: coarse)");
  const pad = PAD_LABELS[usePad()];
  const [confirm, setConfirm] = useState(false);
  const set = (patch) => setSave({ ...save, settings: { ...save.settings, ...patch } });
  const { settings } = save;
  const slider = (key, label) => (
    <label className="row"><span>{label}</span>
      <input type="range" min="0" max="1" step="0.05" value={settings[key]} data-autofocus={key === "music" ? "" : undefined} onChange={(e) => {
        set({ [key]: Number(e.target.value) });
        if (key === "sfx") audio.sfx("punchBig");
      }} />
      <output>{Math.round(settings[key] * 100)}</output>
    </label>
  );
  const toggle = (key, label) => (
    <button type="button" className="row" aria-pressed={settings[key]} onClick={() => {
      audio.sfx("select");
      set({ [key]: !settings[key] });
    }}><span>{label}</span><strong>{settings[key] ? "ON" : "OFF"}</strong></button>
  );
  return (
    <main className="screen settings" ref={nav}>
      <h1>SETTINGS</h1>
      <div className="settings-body">
      <section className="panel options">
        {slider("music", "Music")}
        {slider("sfx", "Sound effects")}
        {platform.vibrates && toggle("vibration", "Vibration")}
        {toggle("scanlines", "CRT scanlines")}
        {platform.canFullscreen() && <button type="button" className="row" onClick={() => platform.toggleFullscreen()}><span>Full screen</span><strong>SWITCH</strong></button>}
        <button type="button" className={`row danger ${confirm ? "armed" : ""}`} onBlur={() => setConfirm(false)} onClick={() => {
          audio.sfx(confirm ? "timeup" : "denied");
          if (confirm) setSave({ ...newSave(), settings });
          setConfirm(!confirm);
        }}><span>Erase progress</span><strong>{confirm ? "PRESS AGAIN" : "ERASE"}</strong></button>
      </section>
      <section className="panel" tabIndex={-1}>
        <h2>CONTROLS</h2>
        <ControlsGuide save={save} touch={touch} />
        <p className="dim">{pad ? `Flick the stick twice to dash. ${pad[9]} pauses.` : `${touch ? "" : "Tap a direction twice to dash. ESC pauses. "}Got a controller? Connect it and press any button on it.`}</p>
      </section>
      </div>
      <Btn kind="hot" sound="back" onClick={() => go("menu")}>DONE</Btn>
    </main>
  );
}
