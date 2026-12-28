// The network behind the home page, without a browser: that it is the lab's
// own cabling, and that it survives exactly what the recorded drills survived.
//
//   node scripts/verify/network-test.mjs
import { CABLES, DEVICES, DRILLS, RECORDED, ROLE, STREAMS, route, status } from '../../src/lab/network.ts';
import { suite } from './fixtures.mjs';

const { check, done } = suite();
const broken = (...ids) => new Set(ids);
const alive = set => STREAMS.filter(s => route(s, set)).map(s => s.id);
const devices = r => r && [r[0].from, ...r.map(h => h.to)];
const stream = id => STREAMS.find(s => s.id === id);

// topology-handoff.md, L1 to L26. L3 joins two machines out on the internet, which are not in the room.
const RECORD = 'L1 INET ISP-1, L2 INET ISP-2, L4 ISP-1 EDGE-R1, L5 ISP-2 EDGE-R1, L6 EDGE-R1 FW-1, L7 FW-1 ACC-1, L8 FW-1 DMZ-SW, L9 CORE-1 CORE-2, L10 CORE-1 CORE-2, L11 CORE-1 ACC-1, L12 CORE-2 ACC-1, L13 CORE-1 ACC-2, L14 CORE-2 ACC-2, L15 ACC-1 WEB-01, L16 ACC-1 APP-01, L17 ACC-1 DB-01, L18 ACC-1 NOC-PC, L19 ACC-2 WEB-02, L20 ACC-2 APP-02, L21 ACC-2 DB-02, L22 ACC-2 SVC-DNS, L23 ACC-2 SVC-MON, L24 DMZ-SW DMZ-WEB, L25 DMZ-SW DMZ-DNS, L26 FW-1 ACC-2';
const key = (id, a, b) => `${id} ${[a, b].sort().join(' ')}`;
const want = RECORD.split(', ').map(r => key(...r.split(' '))).sort();
const have = CABLES.map(c => key(c.id, c.a, c.b)).sort();
check('cabling is the lab record, cable for cable', JSON.stringify(want) === JSON.stringify(have), JSON.stringify(have.filter(h => !want.includes(h))));
check('every device is described', Object.keys(DEVICES).every(d => ROLE[d]));

check('nothing broken: all five streams flow', alive(broken()).length === 5);
check('nothing broken: internet traffic uses provider 2, as it did in the lab', devices(route(stream('public'), broken())).includes('ISP-2'));
for (const id of DRILLS) {
  const s = status(broken(id));
  check(`drill ${id}: every stream recovers, as recorded`, alive(broken(id)).length === 5 && s.recorded && s.detail.includes(`${RECORDED[id].got} of ${RECORDED[id].of}`), JSON.stringify(s));
  // No stream crosses the core pair on a normal day, so pulling one of its two cables moves nothing.
  const moved = STREAMS.some(x => JSON.stringify(route(x, broken())) !== JSON.stringify(route(x, broken(id))));
  check(`drill ${id}: ${id === 'L9' ? 'no stream has to move' : 'at least one stream moves'}`, moved === (id !== 'L9'));
}
check('core 1 off: nothing passes through it', STREAMS.every(s => !devices(route(s, broken('CORE-1'))).includes('CORE-1')));
check('provider 2 cut: traffic uses provider 1', devices(route(stream('out'), broken('L5'))).includes('ISP-1'));
check('rack A uplink cut: rack A reaches core 1 through core 2', JSON.stringify(devices(route(stream('manage'), broken('L11')))).includes('"ACC-1","CORE-2","CORE-1"'));
check('both cores off: only the public website is left', JSON.stringify(alive(broken('CORE-1', 'CORE-2'))) === '["public"]', JSON.stringify(alive(broken('CORE-1', 'CORE-2'))));
check('firewall off: the streams across it stop and the rest do not', JSON.stringify(alive(broken('FW-1'))) === '["web-app","manage"]', JSON.stringify(alive(broken('FW-1'))));
for (const id of [...Object.keys(DEVICES), ...CABLES.map(c => c.id)]) {
  const s = status(broken(id)), recorded = id in RECORDED || id === 'L10';
  if (s.recorded !== recorded || /undefined|null/.test(s.title + s.detail) || (!recorded && /packets/.test(s.detail))) check(`${id}: claims no result that was not recorded`, false, JSON.stringify(s));
}
check('hops join up in every single failure', [...Object.keys(DEVICES), ...CABLES.map(c => c.id)].every(id => STREAMS.every(s => { const r = route(s, broken(id)); return !r || r.every((h, i) => i === 0 || r[i - 1].to === h.from); })));
done();
