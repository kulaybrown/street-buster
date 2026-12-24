import { useEffect, useState } from "react";
import { platform } from "@platform";
import { audio } from "../../game/engine/audio";
import { FIGHTERS } from "../../game/data/fighters";
import { RUSH, STAGES } from "../../game/data/stages";
import { Btn, Header } from "../components/bits";
import { FighterSprite } from "../components/FighterSprite";
import { useMenuNav } from "../hooks";

const BOARDS = [RUSH, ...STAGES];
const WORLD = [["weekly", "THIS WEEK"], ["alltime", "ALL TIME"]];

function Row({ rank, name, score, fighter, mine }) {
  return (
    <li className={mine ? "mine" : ""}>
      <b>{rank}</b>
      <span className="who">{FIGHTERS[fighter] && <FighterSprite id={fighter} w={40} h={40} dy={2} className="rank-face" />}<span>{name}</span></span>
      <strong>{score.toLocaleString("en-US")}</strong>
    </li>
  );
}

/** The world's ten best scores for Rush and every stage, this week and of all time, and the player's own best runs. */
export function RanksScreen({ save, go }) {
  const nav = useMenuNav(() => go("menu"));
  const [board, setBoard] = useState(RUSH.id);
  const [list, setList] = useState(platform.online ? "weekly" : "mine");
  const [attempt, setAttempt] = useState(0);
  const [world, setWorld] = useState(null); // null while loading, "error", or { rows, me }

  useEffect(() => {
    if (list === "mine") return undefined;
    let current = true;
    setWorld(null);
    platform.topScores(board, list).then((s) => current && setWorld(s), () => current && setWorld("error"));
    return () => {
      current = false;
    };
  }, [board, list, attempt]);

  const mine = (save.runs[board] || []).map((r, i) => ({ rank: i + 1, name: FIGHTERS[r.fighter].name, ...r }));
  const scores = list === "mine" ? { rows: mine, me: null } : world;
  const { rows = [], me } = scores || {};
  const pick = (set, value) => () => {
    audio.sfx("select");
    set(value);
  };
  return (
    <main className="screen ranks" ref={nav}>
      <Header title="LEADERBOARD" sub={platform.online ? "Top ten on every stage" : "Your best runs"} gold={save.gold} onBack={() => go("menu")} />
      <div className="ranks-body">
        <div className="boards">
          {BOARDS.map((s) => (
            <button key={s.id} type="button" className={`btn ${s.id === board ? "hot" : ""}`} aria-pressed={s.id === board} data-autofocus={s.id === RUSH.id ? "" : undefined} onClick={pick(setBoard, s.id)}>{s.name}</button>
          ))}
        </div>
        <section className="panel" aria-live="polite">
          {platform.online && (
            <div className="lists">
              {[...WORLD, ["mine", "MY RUNS"]].map(([id, label]) => <button key={id} type="button" className={`btn ${id === list ? "cool" : ""}`} aria-pressed={id === list} onClick={pick(setList, id)}>{label}</button>)}
            </div>
          )}
          {!scores && <p className="dim">Loading scores...</p>}
          {scores === "error" && <><p>The scores could not be loaded.</p><Btn onClick={() => setAttempt(attempt + 1)}>TRY AGAIN</Btn></>}
          {rows.length > 0 && <ol className="scores">{rows.map((r) => <Row key={r.rank} {...r} />)}{me && !rows.some((r) => r.mine) && <Row {...me} />}</ol>}
          {scores && scores !== "error" && !rows.length && <p>{list === "mine" ? "No runs yet. Clear this stage and your score shows up here." : "No scores yet. The first spot is yours to take!"}</p>}
        </section>
      </div>
    </main>
  );
}
