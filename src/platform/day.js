/** The calendar day at a moment, in the player's own time zone, as a number that goes up by one every midnight. */
export const dayOf = (ms) => {
  const d = new Date(ms);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};
