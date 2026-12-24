import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { platform } from "@platform";
import { artUrl, loadAssets } from "./game/engine/assets";
import { audio } from "./game/engine/audio";
import { RUSH, STAGES, STAGE_BY_ID } from "./game/data/stages";
import { adBreaks } from "./platform/ad-breaks";
import { SaveKeeper } from "./platform/keeper";
import { applyResults, newSave, unlockAll } from "./save";
import { TitleScreen } from "./ui/screens/TitleScreen";
import { MenuScreen } from "./ui/screens/MenuScreen";
import { FighterScreen } from "./ui/screens/FighterScreen";
import { StageScreen } from "./ui/screens/StageScreen";
import { GymScreen } from "./ui/screens/GymScreen";
import { HelpScreen } from "./ui/screens/HelpScreen";
import { RanksScreen } from "./ui/screens/RanksScreen";
import { SettingsScreen } from "./ui/screens/SettingsScreen";
import { GameScreen } from "./ui/screens/GameScreen";
import { BootScreen, StageLoading } from "./ui/screens/LoadingScreen";
import { ResultsScreen } from "./ui/screens/ResultsScreen";
import { RewardScreen } from "./ui/screens/RewardScreen";

const params = new URLSearchParams(window.location.search);
const CHEAT = params.get("unlock") === "all";
const keeper = new SaveKeeper((save) => platform.store(save), { delay: platform.saveDelay });
const startedAt = Date.now();

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false); // loaded, and the loading bar has run to its end
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null); // "art" or "save"
  const [save, setSaveState] = useState(newSave);
  const [screen, setScreen] = useState("title");
  const [run, setRun] = useState(null); // { stage, attempt }
  const [outcome, setOutcome] = useState(null); // { results, summary, ranks, doubled }
  const [day, setDay] = useState(null); // today, for the weekly reward
  const breakReady = useRef(false); // an ad is waiting for the end of the results
  const leaving = useRef(false);
  const saveRef = useRef(save);
  const screenRef = useRef(screen);
  screenRef.current = ready ? screen : "loading";

  const setSave = useCallback((next) => {
    saveRef.current = next;
    setSaveState(next);
    if (!CHEAT) keeper.put(next);
  }, []);

  const load = useCallback(async () => {
    setError(null);
    const saved = platform.load().then((s) => [s], () => null);
    try {
      await loadAssets(setProgress);
    } catch {
      setError("art");
      return;
    }
    const found = await saved;
    if (!found) {
      setError("save");
      return;
    }
    saveRef.current = CHEAT ? unlockAll(found[0]) : found[0];
    setSaveState(saveRef.current);
    setLoaded(true);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  /** The stored progress could not be read, so it must not be replaced either. */
  const playUnsaved = () => {
    keeper.locked = true;
    setReady(true);
  };

  useEffect(() => {
    const stops = [
      platform.onPause(() => {
        audio.sleep(true);
        keeper.flush();
      }),
      platform.onResume(() => audio.sleep(false)),
      platform.onBack(() => {
        if (["loading", "title"].includes(screenRef.current)) platform.quit();
        else for (const type of ["keydown", "keyup"]) window.dispatchEvent(new KeyboardEvent(type, { code: "Escape", key: "Escape" }));
      }),
    ];
    const onHide = () => document.hidden && platform.track("session_end", { screen: screenRef.current, trigger: "hidden", duration_seconds: Math.round((Date.now() - startedAt) / 1000) });
    document.addEventListener("visibilitychange", onHide);
    return () => {
      stops.forEach((stop) => stop());
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  useEffect(() => {
    audio.setVolume({ music: save.settings.music, sfx: save.settings.sfx });
  }, [save.settings]);

  useEffect(() => {
    if (!ready) return;
    if (screen === "results") audio.music("results");
    else if (screen === "loading") audio.music(run.stage.music);
    else if (screen !== "game") audio.music("title");
  }, [screen, ready, run]);

  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // How far new players get. Players who have cleared something are past this.
  const isNew = () => !Object.keys(saveRef.current.stages).length && !saveRef.current.rush.best;
  useEffect(() => {
    if (screen === "menu" && isNew()) platform.funnel(1, "press_start");
  }, [screen]);

  const startStage = useCallback((stage, again = false) => {
    if (isNew()) platform.funnel(2, "first_run_started");
    platform.track("stage_start", { stage: stage.id, fighter: saveRef.current.fighter });
    setRun((r) => ({ stage, attempt: (r?.attempt || 0) + 1 }));
    setScreen(again ? "game" : "loading");
  }, []);
  const checkDay = useCallback(() => platform.today().then(setDay), []);
  useEffect(() => {
    if (screen === "menu") checkDay();
  }, [screen, checkDay]);
  const enterStage = useCallback(() => setScreen("game"), []);
  const enterTitle = useCallback(() => setReady(true), []);

  const finishRun = useCallback((results) => {
    const { fighter } = saveRef.current;
    const board = results.endless ? RUSH.id : results.stageId;
    const wasNew = isNew();
    const { save: next, summary } = applyResults(saveRef.current, results);
    setSave(next);
    setOutcome({ results, summary });
    setScreen("results");
    adBreaks.runDone();
    breakReady.current = false;
    if (platform.hasAds() && adBreaks.due(Date.now())) platform.adReady("break").then((ready) => {
      breakReady.current = ready;
    });
    platform.track("stage_end", { stage: board, fighter, score: results.total, cleared: results.cleared, rank: summary.rank, seconds: Math.round(results.elapsed) });
    if (wasNew) platform.funnel(3, "first_run_finished");
    if (summary.firstClear && results.stageId === STAGES[0].id) platform.funnel(4, "tutorial_complete");
    if (CHEAT || !results.total || !(results.cleared || results.endless)) return;
    platform.submitScore({ board, score: results.total, seconds: results.elapsed, fighter }).then((ranks) => setOutcome((o) => (o.results === results ? { ...o, ranks } : o)));
  }, [setSave]);

  /** Everything that leaves the results goes through here: now and then an ad comes first. */
  const afterBreak = (next) => async () => {
    if (leaving.current) return;
    if (breakReady.current && adBreaks.due(Date.now())) {
      breakReady.current = false;
      leaving.current = true;
      await platform.showAd("break", "between_runs", "Between two runs");
      leaving.current = false;
      adBreaks.shown(Date.now());
    }
    next();
  };
  /** The player watched an ad to get the gold of this run a second time. */
  const doubleGold = () => {
    setSave({ ...saveRef.current, gold: saveRef.current.gold + outcome.summary.gold });
    setOutcome({ ...outcome, doubled: true });
  };

  const nextStage = useMemo(() => {
    if (!run || run.stage.endless) return null;
    return STAGES[STAGES.indexOf(STAGE_BY_ID[run.stage.id]) + 1] || null;
  }, [run]);

  if (!ready) {
    return (
      <BootScreen progress={loaded ? 1 : Math.min(0.99, progress)} onDone={enterTitle}>
        {error && (
          <>
            <p>{error === "art" ? "Some art failed to load." : "Your saved progress could not be loaded."} Check your connection and try again.</p>
            <button type="button" className="btn hot" onClick={load}>RETRY</button>
            {error === "save" && <button type="button" className="btn" onClick={playUnsaved}>PLAY WITHOUT SAVING</button>}
          </>
        )}
      </BootScreen>
    );
  }

  const shared = { save, setSave, go: setScreen };
  return (
    <div className={`app ${save.settings.scanlines ? "scanlines" : ""} on-${screen}`}>
      {!["game", "title", "loading"].includes(screen) && <div className="city" style={{ backgroundImage: `url(${artUrl("backgrounds/title")})` }} />}
      {screen === "title" && <TitleScreen {...shared} />}
      {screen === "menu" && <MenuScreen {...shared} day={day} onRush={() => setScreen("fighter-rush")} />}
      {(screen === "fighter" || screen === "fighter-rush") && (
        <FighterScreen {...shared} rush={screen === "fighter-rush"} onReady={() => (screen === "fighter-rush" ? startStage(RUSH) : setScreen("stages"))} />
      )}
      {screen === "stages" && <StageScreen {...shared} onStart={startStage} />}
      {screen === "gym" && <GymScreen {...shared} />}
      {screen === "ranks" && <RanksScreen {...shared} />}
      {screen === "reward" && <RewardScreen {...shared} day={day} checkDay={checkDay} />}
      {screen === "help" && <HelpScreen {...shared} />}
      {screen === "settings" && <SettingsScreen {...shared} />}
      {screen === "loading" && (
        <StageLoading key={run.attempt} stage={run.stage} number={STAGES.indexOf(run.stage) + 1} fighter={save.fighter} loadout={save.loadouts[save.fighter]} onDone={enterStage} />
      )}
      {screen === "game" && (
        <GameScreen key={run.attempt} save={save} setSave={setSave} stage={run.stage} onEnd={finishRun} onRetry={() => startStage(run.stage, true)} onQuit={() => setScreen(run.stage.endless ? "menu" : "stages")} />
      )}
      {screen === "results" && outcome && (
        <ResultsScreen {...shared} go={(to) => afterBreak(() => setScreen(to))()} outcome={outcome} onDouble={doubleGold} stage={run.stage} nextStage={outcome.results.cleared ? nextStage : null} onNext={afterBreak(() => startStage(nextStage))} onRetry={afterBreak(() => startStage(run.stage, true))} />
      )}
    </div>
  );
}
