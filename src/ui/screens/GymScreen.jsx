import { audio } from "../../game/engine/audio";
import { MAX_LEVEL, UPGRADES, upgradeCost } from "../../game/data/upgrades";
import { buyUpgrade } from "../../save";
import { Gold, Header } from "../components/bits";
import { FighterSprite } from "../components/FighterSprite";
import { useMenuNav } from "../hooks";

export function GymScreen({ save, setSave, go }) {
  const nav = useMenuNav(() => go("menu"));
  return (
    <main className="screen gym" ref={nav}>
      <Header title="THE GYM" sub="Upgrades apply to every fighter" gold={save.gold} onBack={() => go("menu")} />
      <div className="gym-body">
        <FighterSprite id={save.fighter} mode="show" className="gym-fighter" />
        <div className="gym-list">
          {Object.entries(UPGRADES).map(([id, u], i) => {
            const level = save.upgrades[id];
            const cost = upgradeCost(level);
            const max = level >= MAX_LEVEL;
            return (
              <button
                key={id} type="button" className={`upgrade ${max ? "max" : save.gold < cost ? "poor" : ""}`} data-autofocus={i === 0 ? "" : undefined}
                onClick={() => {
                  const next = buyUpgrade(save, id);
                  audio.sfx(next ? "buy" : "denied");
                  if (next) setSave(next);
                }}
              >
                <span><b>{u.name}</b><em>{u.text}</em></span>
                <span className="pips" role="img" aria-label={`Level ${level} of ${MAX_LEVEL}`}>{Array.from({ length: MAX_LEVEL }, (_, k) => <i key={k} className={k < level ? "on" : ""} />)}</span>
                {max ? <strong>MAX</strong> : <Gold value={cost} />}
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}
