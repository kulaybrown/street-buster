import { useEffect, useState } from "react";
import { audio } from "../../game/engine/audio";
import { FIGHTERS } from "../../game/data/fighters";
import { AdButton } from "../components/AdButton";
import { Btn, Gold, Stars } from "../components/bits";
import { FighterSprite } from "../components/FighterSprite";
import { useMenuNav } from "../hooks";

export function ResultsScreen({ save, go, outcome, stage, nextStage, onNext, onRetry, onDouble }) {
  const { results, summary, ranks, doubled } = outcome;
  const good = results.cleared || results.endless;
  const nav = useMenuNav(() => go(stage.endless ? "menu" : "stages"));
  const [step, setStep] = useState(0);
  const last = results.lines.length + 2;

  // Tally one line at a time, then stamp the rank.
  useEffect(() => {
    if (step >= last) return undefined;
    const timer = window.setTimeout(() => {
      audio.sfx(step + 1 === last ? "stamp" : step + 1 === last - 1 ? "coin" : "count");
      setStep(step + 1);
    }, step === 0 ? 350 : 260);
    return () => window.clearTimeout(timer);
  }, [step, last]);

  return (
    <main className={`screen results ${good ? "won" : "lost"}`} ref={nav} style={{ "--tint": FIGHTERS[save.fighter].color }}>
      <h1>{results.endless ? "RUSH OVER" : results.cleared ? "DESTROYED!" : "TIME UP"}</h1>
      <p className="place">{stage.name}</p>
      <div className="results-body">
        <div className="results-hero">
          <FighterSprite id={save.fighter} mode={good ? "win" : "hurt"} className="big-fighter" />
          {step >= last && <span className={`rank stamp r-${summary.rank}`}>{summary.rank}</span>}
        </div>
        <section className="panel tally">
          {results.lines.map((l, i) => <div key={l.label} className={i < step ? "in" : ""}><span>{l.label}</span><b>{l.value.toLocaleString("en-US")}</b></div>)}
          <div className={`total ${step >= results.lines.length + 1 ? "in" : ""}`}><span>TOTAL</span><b>{results.total.toLocaleString("en-US")}</b></div>
          <div className={`payout ${step >= last ? "in" : ""}`}>
            <Stars n={summary.stars} size="lg" /><span className="plus">+<Gold value={summary.gold * (doubled ? 2 : 1)} /></span>
          </div>
          <p className={`notes ${step >= last ? "in" : ""}`}>
            {summary.record && <em>NEW BEST</em>}
            {ranks?.alltime && <em>WORLD RANK #{ranks.alltime.toLocaleString("en-US")}</em>}
            {ranks?.weekly && <em>THIS WEEK #{ranks.weekly.toLocaleString("en-US")}</em>}
            {summary.unlocked && <em>UNLOCKED: {summary.unlocked.name}</em>}
            {stage.boss && summary.firstClear && <em>WORLD TOUR COMPLETE!</em>}
            {!good && <span>{stage.tip}</span>}
          </p>
          {step >= last && summary.gold > 0 && <AdButton id="results_double_gold" name="Double the gold of a run" onEarned={onDouble}>WATCH AD: DOUBLE GOLD</AdButton>}
        </section>
      </div>
      <footer className="foot">
        {nextStage && <Btn kind="hot" autoFocus onClick={onNext}>NEXT STAGE ></Btn>}
        <Btn kind={nextStage ? "" : "hot"} autoFocus={!nextStage} onClick={onRetry}>{good ? "PLAY AGAIN" : "TRY AGAIN"}</Btn>
        <Btn sound="back" onClick={() => go(stage.endless ? "menu" : "stages")}>{stage.endless ? "MENU" : "STAGES"}</Btn>
        <Btn sound="back" onClick={() => go(stage.endless ? "fighter-rush" : "fighter")}>FIGHTERS</Btn>
      </footer>
    </main>
  );
}
