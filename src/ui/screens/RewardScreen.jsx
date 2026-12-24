import { useEffect, useState } from "react";
import { artUrl } from "../../game/engine/assets";
import { audio } from "../../game/engine/audio";
import { WEEK } from "../../game/data/rewards";
import { claimReward, rewardState } from "../../save";
import { AdButton } from "../components/AdButton";
import { Btn, Gold, Header } from "../components/bits";
import { useMenuNav } from "../hooks";

const Chest = ({ open }) => <i className={`chest ${open ? "open" : ""}`} aria-hidden="true" style={{ backgroundImage: `url(${artUrl("ui/chest")})` }} />;

/** The weekly reward: gold for seven days, one a day. A missed day costs nothing, the week just waits. */
export function RewardScreen({ save, setSave, go, day, checkDay }) {
  const nav = useMenuNav(() => go("menu"));
  const [won, setWon] = useState(null); // what was claimed on this visit
  useEffect(() => {
    checkDay();
  }, [checkDay]);
  const { done, ready } = rewardState(save, day);
  const claim = () => {
    const next = claimReward(save, day);
    if (!next) return;
    audio.sfx("buy");
    setWon(next.gold - save.gold);
    setSave(next);
  };
  return (
    <main className="screen reward" ref={nav}>
      <Header title="WEEKLY REWARD" sub="Free gold, once a day" gold={save.gold} onBack={() => go("menu")} />
      <ol className="week">
        {WEEK.map((gold, i) => {
          const last = i === WEEK.length - 1;
          return (
            <li key={gold} className={`panel ${i < done ? "claimed" : ""} ${i === done && ready ? "today" : ""} ${last ? "jackpot" : ""}`}>
              <b>DAY {i + 1}</b>
              {last ? <Chest open={i < done} /> : <i className="coins" aria-hidden="true">{Array.from({ length: 1 + Math.floor(i / 2) }, (_, k) => <i key={k} className="coin" />)}</i>}
              <strong>{i < done ? "GOT IT" : `+${gold}`}</strong>
            </li>
          );
        })}
      </ol>
      <footer className="claim" aria-live="polite">
        {day === null && <><p>The date could not be checked. Are you online?</p><Btn kind="hot" onClick={checkDay}>TRY AGAIN</Btn></>}
        {day !== null && ready && <Btn kind="hot" autoFocus onClick={claim}>CLAIM DAY {done + 1}: +{WEEK[done]} GOLD</Btn>}
        {day !== null && !ready && (
          <>
            {won && <p className="won">You got <Gold value={won} /></p>}
            {won && <AdButton key={day} id="weekly_reward_double" name="Double the weekly reward" onEarned={() => {
              setSave({ ...save, gold: save.gold + won });
              setWon(won * 2);
            }}>WATCH AD: DOUBLE IT</AdButton>}
            <p className="dim">{done === WEEK.length ? "Week complete! A new one starts tomorrow." : `Come back tomorrow for day ${done + 1}.`}</p>
          </>
        )}
      </footer>
    </main>
  );
}
