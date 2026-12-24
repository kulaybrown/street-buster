import { useRef, useState } from "react";
import { artUrl, hasImg } from "../../game/engine/assets";
import { audio } from "../../game/engine/audio";
import { STAGES } from "../../game/data/stages";
import { stageUnlocked } from "../../save";
import { Btn, Header, Stars } from "../components/bits";
import { useMenuNav } from "../hooks";

const backdrop = (bg) => [`backgrounds/${bg}_near`, `backgrounds/${bg}_far`].filter(hasImg).map((n) => `url(${artUrl(n)})`).join(", ");

export function StageScreen({ save, go, onStart }) {
  const latest = STAGES.reduce((best, _, i) => (stageUnlocked(save, i) ? i : best), 0);
  const firstOpen = STAGES.findIndex((s, i) => stageUnlocked(save, i) && !save.stages[s.id]?.cleared);
  const [index, setIndex] = useState(firstOpen >= 0 ? firstOpen : latest);
  const nav = useMenuNav(() => go("fighter"));
  const stage = STAGES[index];
  const open = stageUnlocked(save, index);
  const record = save.stages[stage.id];
  const chosen = useRef(false);
  return (
    <main className="screen stages" ref={nav}>
      <Header title="WORLD TOUR" sub="Pick something to destroy" gold={save.gold} onBack={() => go("fighter")} />
      <div className="stages-body">
        <div className="stage-grid">
          {STAGES.map((s, i) => {
            const ok = stageUnlocked(save, i);
            const r = save.stages[s.id];
            return (
              <button
                key={s.id} type="button" className={`stage-card ${i === index ? "sel" : ""} ${ok ? "" : "locked"} ${s.boss ? "boss" : ""}`} data-autofocus={i === index ? "" : undefined}
                onPointerDown={() => {
                  chosen.current = i === index;
                }}
                onFocus={() => setIndex(i)}
                onClick={(event) => {
                  // The first tap picks a stage, the next one starts it. Keys start it at once: focus already picked it.
                  const start = chosen.current || event.detail === 0;
                  setIndex(i);
                  if (!ok) audio.sfx("denied");
                  else if (start) {
                    audio.sfx("select");
                    onStart(s);
                  } else audio.sfx("move");
                }}
              >
                <span className="thumb" style={{ backgroundImage: backdrop(s.bg) }} />
                <span className="num">{i + 1}</span>
                <b>{ok ? s.name : "???"}</b>
                {ok ? <Stars n={r?.stars || 0} /> : <span className="lock" aria-label="Locked" />}
              </button>
            );
          })}
        </div>
        <section className="stage-info" aria-live="polite">
          <div className="stage-hero" style={{ backgroundImage: backdrop(stage.bg) }}>
            {record?.cleared && record.best > 0 && <span className={`rank r-${record.rank}`}>{record.rank}</span>}
          </div>
          <h2>{open ? stage.name : "LOCKED"}</h2>
          <p className="place">{stage.place} · {stage.time}s</p>
          <p>{open ? stage.goal : `Clear stage ${index} to unlock this one.`}</p>
          {open && <p className="tip">{stage.tip}</p>}
          {open && <p className="best">Best {record?.best ? record.best.toLocaleString("en-US") : "none yet"} · 3 stars at {stage.par[1].toLocaleString("en-US")}</p>}
          <Btn kind="hot" disabled={!open} onClick={() => onStart(stage)}>SMASH IT ></Btn>
        </section>
      </div>
    </main>
  );
}
