import { artUrl } from "../../game/engine/assets";
import { FIGHTERS } from "../../game/data/fighters";
import { STAGES } from "../../game/data/stages";
import { WEEK } from "../../game/data/rewards";
import { rewardState, totalStars } from "../../save";
import { Btn, Gold } from "../components/bits";
import { FighterSprite } from "../components/FighterSprite";
import { useMenuNav } from "../hooks";

export function MenuScreen({ save, go, day, onRush }) {
  const nav = useMenuNav(() => go("title"));
  const cleared = STAGES.filter((s) => save.stages[s.id]?.cleared).length;
  const reward = rewardState(save, day);
  return (
    <main className="screen menu" ref={nav}>
      <img className="pixel logo small" src={artUrl("ui/logo")} alt="Bonus Game" />
      <div className="menu-body">
        <nav className="menu-list">
          <Btn kind="hot big" autoFocus onClick={() => go("fighter")}><b>WORLD TOUR</b><small>{cleared}/{STAGES.length} stages · {totalStars(save)}/{STAGES.length * 3} stars</small></Btn>
          <Btn kind="cool big" onClick={onRush}><b>RUSH MODE</b><small>{save.rush.best ? `Best ${save.rush.best.toLocaleString("en-US")} · round ${save.rush.rounds}` : "Smash to stay alive"}</small></Btn>
          <div className="menu-row">
            <Btn kind="big" onClick={() => go("gym")}><b>THE GYM</b><small>Buy upgrades</small></Btn>
            <Btn kind="big" className={reward.ready ? "waiting" : ""} onClick={() => go("reward")}><b>REWARDS</b><small>{reward.ready ? `Day ${reward.done + 1}: +${WEEK[reward.done]} gold!` : `Day ${reward.done} of 7 done`}</small></Btn>
          </div>
          <Btn onClick={() => go("ranks")}>LEADERBOARD</Btn>
          <div className="menu-row">
            <Btn onClick={() => go("help")}>HOW TO PLAY</Btn>
            <Btn onClick={() => go("settings")}>SETTINGS</Btn>
          </div>
        </nav>
        <aside className="menu-hero" style={{ "--tint": FIGHTERS[save.fighter].color }}>
          <FighterSprite id={save.fighter} mode="show" className="menu-fighter" />
          <p>{FIGHTERS[save.fighter].name}</p>
          <Gold value={save.gold} />
        </aside>
      </div>
    </main>
  );
}
