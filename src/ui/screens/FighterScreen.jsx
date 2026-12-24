import { useState } from "react";
import { artUrl } from "../../game/engine/assets";
import { audio } from "../../game/engine/audio";
import { FIGHTERS, FIGHTER_IDS } from "../../game/data/fighters";
import { LOADOUT_SIZE, SKILLS } from "../../game/data/skills";
import { buyFighter, buySkill, toggleSkill } from "../../save";
import { Btn, Gold, Header } from "../components/bits";
import { FighterSprite } from "../components/FighterSprite";
import { PAD_LABELS } from "../../platform/pad";
import { useMedia, useMenuNav, usePad } from "../hooks";

const Stat = ({ label, value }) => (
  <div className="stat"><span>{label}</span><div className="pips" role="img" aria-label={`${value} of 10`}>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < value ? "on" : ""} />)}</div></div>
);

export function FighterScreen({ save, setSave, go, rush, onReady }) {
  const [id, setId] = useState(save.fighter);
  const nav = useMenuNav(() => go("menu"));
  const touch = useMedia("(pointer: coarse)");
  const pad = PAD_LABELS[usePad()];
  const keys = pad ? [pad[4], pad[5]] : touch ? ["1", "2"] : ["C", "V"];
  const f = FIGHTERS[id];
  const owned = save.fighters.includes(id);
  const loadout = save.loadouts[id];

  const choose = (next) => {
    setId(next);
    if (save.fighters.includes(next)) setSave({ ...save, fighter: next });
  };
  const purchase = (result) => {
    audio.sfx(result ? "buy" : "denied");
    if (result) setSave(result);
  };
  const onSkill = (skill) => {
    if (!owned) return audio.sfx("denied");
    if (!save.skills.includes(skill)) return purchase(buySkill(save, skill));
    audio.sfx("select");
    return setSave(toggleSkill(save, id, skill));
  };

  return (
    <main className="screen fighters" ref={nav} style={{ "--tint": f.color, "--accent": f.accent }}>
      <Header title="CHOOSE YOUR FIGHTER" sub={rush ? "Rush Mode" : "World Tour"} gold={save.gold} onBack={() => go("menu")} />
      <div className="fighters-body">
        <section className="stagebox">
          <div className="spot" />
          <FighterSprite key={id} id={id} mode={owned ? "show" : "idle"} locked={!owned} className="big-fighter" />
          <h2>{f.name}</h2>
          <p className="title-line">{f.title}</p>
          <p className="bio">{f.bio}</p>
        </section>
        <section className="detail">
          <div className="roster" role="group" aria-label="Fighters">
            {FIGHTER_IDS.map((k) => (
              <button
                key={k} type="button" className={`face ${k === id ? "sel" : ""} ${save.fighters.includes(k) ? "" : "locked"}`} style={{ "--tint": FIGHTERS[k].color }}
                aria-label={`${FIGHTERS[k].name}${save.fighters.includes(k) ? "" : `, locked, ${FIGHTERS[k].price} gold`}`} aria-pressed={k === id} data-autofocus={k === save.fighter ? "" : undefined}
                onClick={(e) => {
                  // Keyboard and gamepad (detail 0): confirming the current fighter moves on.
                  const confirmed = k === id && owned && e.detail === 0;
                  audio.sfx(confirmed ? "select" : "move");
                  if (confirmed) onReady();
                  else choose(k);
                }}
              >
                <FighterSprite id={k} mode="idle0" locked={!save.fighters.includes(k)} w={34} h={34} dy={23} />
                {!save.fighters.includes(k) && <span className="lock" aria-hidden="true" />}
              </button>
            ))}
          </div>
          <div className="stats">
            <Stat label="POWER" value={f.str} />
            <Stat label="SPEED" value={f.spd} />
            <Stat label="TECH" value={f.tech} />
          </div>
          <p className="trait"><b>{f.trait.name}:</b> {f.trait.text}</p>
          <h3>SKILLS <small>{owned ? `${loadout.length}/${LOADOUT_SIZE} equipped` : "unlock to equip"}</small></h3>
          <div className="skills">
            {f.skills.map((s) => {
              const have = save.skills.includes(s);
              const slot = loadout.indexOf(s);
              return (
                <button key={s} type="button" className={`skill ${slot >= 0 && owned ? "on" : ""} ${have ? "" : "unowned"}`} onClick={() => onSkill(s)} aria-pressed={slot >= 0}>
                  <img className="pixel" src={artUrl(`icons/${s}`)} alt="" />
                  <span><b>{SKILLS[s].name}</b><em>{SKILLS[s].text}</em></span>
                  {!have ? <Gold value={SKILLS[s].price} /> : slot >= 0 && owned ? <kbd>{keys[slot]}</kbd> : null}
                </button>
              );
            })}
            <div className="skill super"><span className="super-badge">SUPER</span><span><b>{SKILLS[f.superId].name}</b><em>{SKILLS[f.superId].text}</em></span></div>
          </div>
        </section>
      </div>
      <footer className="foot">
        {owned
          ? <Btn kind="hot" onClick={onReady}>{rush ? "START RUSH >" : "PICK A STAGE >"}</Btn>
          : <Btn kind="hot" sound={null} onClick={() => purchase(buyFighter(save, id))} className={save.gold < f.price ? "short" : ""}>{save.gold < f.price ? `NEED ${f.price - save.gold} MORE GOLD` : `UNLOCK FOR ${f.price}`}</Btn>}
      </footer>
    </main>
  );
}
