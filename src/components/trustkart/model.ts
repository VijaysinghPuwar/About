import RACES from './races.json' with { type: 'json' };

/*
  Twelve shoppers order the last three of a product at the same moment. Every race
  here happened: TrustKart ran on my computer, and the times are the database's own,
  in thousandths of a second. The page shows them a thousand times slower, so one of
  its seconds is one of theirs. portfolio-reference/trustkart-page says how to
  record more.

  A shopper's line is: when their order reached the database, when it got in line for
  the shelf, when it had the shelf to itself, and when it was over. An order that saw
  an empty shelf before it got there has nothing for the two in the middle.
*/
export { RACES };
export const SHOPPERS = 12, STOCK = 3, YOU = 2;
export const [ORDER, BUY, SOLD_OUT, COUNT] = [0, 1, 2, 3];
export const STEPS = ['Order', 'Buy', 'Sold out', 'Count'];

/** Before the first order, for reading what is about to happen; and after the last answer. */
const LEAD = 1.3, AFTER = 1.5, HOLD = 4.5;

export interface Shopper { i: number; came: number; lined: number; got: number; over: number; /** It got to the shelf at all. */ shelf: boolean; sold: boolean; place: number }

/** A race with its shoppers in the order they were served. */
export const served = (race: number): Shopper[] => {
  const all = RACES[race % RACES.length].map(([came, lined, got, over], i) => ({ i, came: came!, lined: lined ?? over!, got: got ?? over!, over: over!, shelf: got !== null }));
  all.sort((a, b) => a.over - b.over || a.got - b.got || a.lined - b.lined);
  // The database writes the time to the thousandth, so several can be over in the same one. They are spread over it.
  return all.map((s, place) => {
    const same = all.filter((o, k) => k >= STOCK && o.over === s.over), at = same.indexOf(s);
    return { ...s, place, sold: place < STOCK, over: at < 0 ? s.over : s.over + (at + 0.5) / same.length };
  });
};

const cache = new Map<number, Shopper[]>();
export const shoppers = (race: number) => { const k = race % RACES.length; if (!cache.has(k)) cache.set(k, served(k)); return cache.get(k)!; };

/** When each step starts, in seconds of the page, and when the last one is over. */
export function starts(race: number): number[] {
  const all = shoppers(race), end = Math.max(...all.map(s => s.over));
  return [0, LEAD + all[0].got, LEAD + all[STOCK - 1].over, LEAD + end + AFTER, LEAD + end + AFTER + HOLD];
}
export const lasts = (race: number, step: number) => { const s = starts(race); return s[step + 1] - s[step]; };

/** What the store has said so far, `t` seconds into a step. */
export function told(race: number, step: number, t: number) {
  const now = starts(race)[step] + t - LEAD, over = shoppers(race).filter(s => s.over <= now + 1e-6), sold = over.filter(s => s.sold).length;
  return { left: STOCK - sold, sold, refused: over.length - sold };
}

const nth = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 10 < 4 && Math.floor(n / 10) !== 1 ? n % 10 : 0]}`;
export function says(race: number, step: number): string {
  if (step === ORDER) return '12 shoppers order the last 3 at the same moment. One cart is yours.';
  if (step === BUY) return 'The database gives the shelf to one order at a time, until it is paid for.';
  if (step === SOLD_OUT) return 'The other 9 are told it just sold out. Nothing leaves their wallets.';
  const you = shoppers(race).find(s => s.i === YOU)!;
  return `3 sold, 9 refused. You were ${nth(you.place + 1)} in line, so ${you.sold ? 'one of them is yours' : 'yours was refused'}.`;
}

// ── where everything is, in metres. The shelf is in the middle and the carts stand round the front of it.

export const NEAR = 2.12, FAR = 2.8, SIZE = 0.84, SHELF = { half: 0.86, deep: 0.24, top: 0.98 };
/** Whose place is where, so that yours is at the front. */
export const seat = (i: number) => ((((i + 4) % SHOPPERS) / (SHOPPERS - 1)) * 2 - 1) * 98 * Math.PI / 180;

const ease = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Numbers for a cart: x, z, the way it faces, and how pale it has gone. For a box: its middle and the way it faces. For the line: from, to and how solid. */
export const CART = 4, BOX = 4;
export interface Pose { carts: Float32Array; boxes: Float32Array; line: { to: number; reach: number; solid: number } }

/** Which box each buyer takes: the one on their side of the shelf, of those that are left. */
function takes(race: number): number[] {
  const free = [0, 1, 2];
  return shoppers(race).slice(0, STOCK).map(s => { const x = Math.sin(seat(s.i)); free.sort((a, b) => Math.abs(a - 1 - x * 1.4) - Math.abs(b - 1 - x * 1.4)); return free.shift()!; });
}

/** Everything `t` seconds into a step of a race. */
export function pose(race: number, step: number, t: number): Pose {
  const now = starts(race)[step] + t - LEAD, all = shoppers(race), which = takes(race);
  const carts = new Float32Array(SHOPPERS * CART), boxes = new Float32Array(STOCK * BOX), line = { to: 0, reach: 0, solid: 0 };
  for (const s of all) {
    const a = seat(s.i), away = s.sold ? 0 : ease((now - s.over - 0.1) / 0.75), turn = s.sold ? 0 : ease((now - s.over - 0.45) / 0.75);
    // It sets off when it reaches the database, and is there when it is in line. One that came too late only gets part of the way.
    const there = ease((now - s.came) / Math.max(0.9, s.lined - s.came)), r = mix(mix(FAR, NEAR, there), FAR, away);
    carts.set([Math.sin(a) * r, Math.cos(a) * r, a + Math.PI + turn * Math.PI, turn], s.i * CART);

    // The line from the shelf to the order that has it. One that came too late never does.
    const from = s.sold ? s.got : s.over - 0.3, until = s.over, on = !s.shelf ? 0 : Math.min(ease((now - from) / 0.25), 1 - ease((now - until) / 0.2));
    if (on > line.solid) { line.to = a; line.reach = ease((now - from) / 0.3); line.solid = on; }

    if (!s.sold) continue;
    const box = which[s.place], x = (box - 1) * 0.52, k = ease((now - s.got - 0.2) / Math.max(0.6, s.over - s.got - 0.25));
    const [tx, tz] = [Math.sin(a) * (NEAR - 0.02), Math.cos(a) * (NEAR - 0.02)];
    boxes.set([mix(x, tx, k), mix(SHELF.top, 0.52 * SIZE, k) + Math.sin(k * Math.PI) * 0.34, mix(0, tz, k), mix(0, a, k)], box * BOX);
  }
  return { carts, boxes, line };
}
