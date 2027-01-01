import { at, clock, recorded, type Name } from './replay.ts';

/** What is taken away, as the visitor reads it. */
export const CHOICES: Record<Name, string> = {
  calm: 'Nothing',
  short: 'The connection, for 2 minutes',
  long: 'The connection, for 10 minutes',
  server: 'The audio server',
  database: 'The database',
};

/** What came out of the app around the moment that matters. */
export const SOUNDS: Record<Name, string> = {
  calm: '/projects/webaudio/calm.m4a',
  short: '/projects/webaudio/short.m4a',
  long: '/projects/webaudio/long.m4a',
  server: '/projects/webaudio/server.m4a',
  database: '/projects/webaudio/database.m4a',
};

interface Told { title: string; text: string; /** Under the sound, where it is missing. */ fault: string; /** Second, and what happened then. */ events: [number, string][] }

const minutes = (s: number) => `${Math.floor(s / 60)}\u00a0min\u00a0${Math.round(s % 60)}\u00a0s`;
const ready = (n: Name, t: number) => { const a = at(n, t); return clock(a.loaded - a.heard); };

/** What happened in each, with every time and length read from the recording. */
const TOLD: Record<Name, () => Told> = {
  calm: () => {
    const { tickets, end } = recorded.calm, renewed = tickets.slice(1);
    return {
      title: 'New tickets, same sound', fault: '',
      text: `A ticket is good for 15 minutes and this story lasts ${clock(end)}. The app gets the next ticket two minutes early, and the sound goes on without a break.`,
      events: [[0, 'First ticket. The story starts'], ...renewed.map(([t], i): [number, string] => [t, i ? 'And another' : 'New ticket, while it plays']), [end, 'The end']],
    };
  },
  short: () => {
    const [from, to] = recorded.short.fault!, { end } = recorded.short;
    return {
      title: 'Nobody hears it', fault: 'No connection',
      text: `When the connection went, the next ${ready('short', from)} of the story was already on the phone. The app had no need to ask for more until it was back.`,
      events: [[0, 'The story starts'], [from, 'The connection goes'], [to, 'It comes back'], [end, 'The end, with nothing missed']],
    };
  },
  long: () => {
    const { fault, stopped, end } = recorded.long, [from, to] = fault!, [halt, go] = stopped!;
    return {
      title: 'It stops, and keeps the place', fault: 'No connection',
      text: `After ${minutes(halt - from)} the browser asked for more and got nothing, so the app stopped and showed Retry. One press after the connection was back, it went on from ${clock(at('long', halt + 1).heard)}.`,
      events: [[0, 'The story starts'], [from, 'The connection goes'], [halt, 'It stops and shows Retry'], [to, 'The connection comes back'], [go, 'Retry is pressed, and it goes on'], [end, 'The end']],
    };
  },
  server: () => {
    const { fault, ways, gap, end } = recorded.server, [from] = fault!, spare = ways.find(w => w[1] === 'spare')![0];
    return {
      title: 'The backup route takes over', fault: 'Audio server down',
      text: `The phone played what it had for ${minutes(spare - from)}. Then it needed more and got no answer, so it changed to the backup route by itself. The sound was gone for ${gap} seconds.`,
      events: [[0, 'The story starts'], [from, 'The audio server goes down'], [spare, 'It changes to the backup route'], [end, 'The end']],
    };
  },
  database: () => {
    const { fault, stopped, tickets } = recorded.database, [from] = fault!, over = tickets.at(-1)![1], [halt] = stopped!;
    return {
      title: `It plays on for ${Math.floor((halt - from) / 60)} minutes`, fault: 'Database down',
      text: 'The audio server can check a ticket by itself, so a story that is playing does not need the database. It stops when the ticket has run out and the phone needs more.',
      events: [[0, 'The story starts'], [from, 'The database goes down'], [over, 'The ticket runs out'], [halt, 'It needs more, and stops']],
    };
  },
};
const kept = new Map<Name, Told>();
export const story = (n: Name) => { if (!kept.has(n)) kept.set(n, TOLD[n]()); return kept.get(n)!; };
