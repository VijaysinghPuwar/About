import { FLANGE, HUB, LAYOUT, ROLL, path, wound } from './tape';
import { STORY, SHEET, type at } from './replay';

const COLOUR = { stored: 'hsl(200 4% 62%)', held: 'hsl(var(--signal))', heard: 'hsl(var(--foreground))' };

/** The machine without WebGL: the same way of the tape, from the same moment, drawn as lines. */
export function Flat({ now }: { now: ReturnType<typeof at> }) {
  const place = LAYOUT.wide, whole = STORY / 60, stored = (STORY - now.loaded) / 60, heard = now.heard / 60, { supply, takeup, rolls, gate, phone } = place;
  const p = path(place, wound(stored, whole), wound(heard, whole), (now.loaded - now.heard) / 60), k = 1000, y = (v: number) => (0.6 - v) * k, x = (v: number) => (v + 0.88) * k;
  const [w, h] = SHEET.cell, [px, py] = [x(phone.at[0] - phone.half[0]), y(phone.at[1] + phone.half[1])];
  return (
    <svg className="wa-flat" viewBox="0 0 1790 600" role="img" aria-label="The story on its way from storage to the phone">
      {([[supply, stored, 'stored'], [takeup!, heard, 'heard']] as const).map(([[cx, cy], m, part]) => (
        <g key={part}>
          <circle cx={x(cx)} cy={y(cy)} r={wound(m, whole) * k} fill={COLOUR[part]} /><circle cx={x(cx)} cy={y(cy)} r={HUB * k} fill="hsl(var(--background))" />
          <circle cx={x(cx)} cy={y(cy)} r={FLANGE * k} fill="none" stroke="hsl(var(--border-strong))" strokeWidth="6" />
        </g>
      ))}
      {(['stored', 'held', 'heard'] as const).map(part => <path key={part} fill="none" stroke={COLOUR[part]} strokeWidth="6" d={p.map((q, i) => (i && q.part === part && !(part === 'held' && p[i - 1].part === 'stored' && !now.link) ? `M${x(p[i - 1].at[0]).toFixed(1)} ${y(p[i - 1].at[1]).toFixed(1)}L${x(q.at[0]).toFixed(1)} ${y(q.at[1]).toFixed(1)}` : '')).join('')} />)}
      {rolls.map(([cx, cy]) => <circle key={cx} cx={x(cx)} cy={y(cy)} r={ROLL * k - 4} fill="hsl(var(--border-strong))" />)}
      {now.way === 'server' && <text x={x(gate[0])} y={y(gate[1] + 0.05)} textAnchor="middle" fontSize="44" fontWeight="700" fill="hsl(var(--foreground))">{now.ticket === null ? '' : now.ticket <= 0 ? 'Ticket over' : `${Math.ceil(now.ticket)} min`}</text>}
      <svg x={px} y={py} width={phone.half[0] * 2 * k} height={phone.half[1] * 2 * k} viewBox={`${now.screen * w} 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice"><image href="/projects/webaudio/screens.webp" width={SHEET.width} height={SHEET.height} /></svg>
    </svg>
  );
}
