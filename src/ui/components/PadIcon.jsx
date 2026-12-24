import { artUrl } from "../../game/engine/assets";

/** The pictures in public/art/ui/pad.png, in order. */
const PAD_ICONS = ["punch", "kick", "jump", "dash", "super", "pause"];

export const PadIcon = ({ name }) => (
  <i className="pad-icon" aria-hidden="true" style={{ backgroundImage: `url(${artUrl("ui/pad")})`, backgroundPositionX: `${(PAD_ICONS.indexOf(name) / (PAD_ICONS.length - 1)) * 100}%` }} />
);
