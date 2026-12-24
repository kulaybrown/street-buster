import { useEffect, useState } from "react";
import { platform } from "@platform";
import { audio } from "../../game/engine/audio";
import { adBreaks } from "../../platform/ad-breaks";
import { Btn } from "./bits";

/**
 * "Watch an ad for ...". It shows nothing where ads don't exist (the web version, computers), and pays only for an ad watched to its end.
 * `id` and `name` tell RUN which offer it was.
 */
export function AdButton({ id, name, children, onEarned }) {
  const [state, setState] = useState("checking"); // checking, ready, none, playing, unfinished, earned
  useEffect(() => {
    let current = true;
    if (platform.hasAds()) platform.adReady("reward").then((ready) => current && setState(ready ? "ready" : "none"));
    return () => {
      current = false;
    };
  }, []);
  if (!platform.hasAds() || state === "earned" || state === "none") return null;
  const watch = async () => {
    setState("playing");
    const earned = await platform.showAd("reward", id, name);
    adBreaks.shown(Date.now());
    setState(earned ? "earned" : "unfinished");
    if (!earned) return;
    audio.sfx("coin");
    onEarned();
  };
  return (
    <span className="ad-offer">
      <Btn kind="ad" disabled={state === "checking" || state === "playing"} onClick={watch}><i className="play" aria-hidden="true" />{children}</Btn>
      {state === "unfinished" && <small>Watch the ad to the end to get your gold.</small>}
    </span>
  );
}
