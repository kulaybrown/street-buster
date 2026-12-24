import { audio } from "../../game/engine/audio";

export function Btn({ children, onClick, sound = "select", className = "", kind = "", autoFocus, ...rest }) {
  return (
    <button
      type="button"
      className={`btn ${kind} ${className}`}
      data-autofocus={autoFocus ? "" : undefined}
      onClick={(e) => {
        audio.unlock();
        if (sound) audio.sfx(sound);
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export const Gold = ({ value }) => (
  <span className="gold"><i className="coin" aria-hidden="true" />{value.toLocaleString("en-US")}<span className="sr"> gold</span></span>
);

export const Stars = ({ n, size = "" }) => (
  <span className={`stars ${size}`} role="img" aria-label={`${n} of 3 stars`}>
    {[1, 2, 3].map((i) => <i key={i} className={i <= n ? "on" : ""} style={{ "--i": i }} />)}
  </span>
);

export function Header({ title, sub, gold, onBack }) {
  return (
    <header className="head">
      <Btn kind="ghost" sound="back" onClick={onBack} aria-label="Back">&lt; <span className="wide-only">BACK</span></Btn>
      <div className="head-title"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      <Gold value={gold} />
    </header>
  );
}
