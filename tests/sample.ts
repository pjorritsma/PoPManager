import { PARTS } from '../src/data/tables.ts';
import { emptyPort, type Crew, type Port } from '../src/core/port.ts';

const x = (n: number, t: Exclude<Crew['t'], 'x'>, l: number): Crew[] => Array.from({ length: n }, () => ({ t, l }));

/** The sample crew and captains. */
export function samplePort(cc: Port['parts']['cc'] = 0): Port {
  const h = emptyPort();
  h.roster.s = [...x(8, 'gu', 10), ...x(7, 'zh', 10), ...x(7, 'st', 10), ...x(1, 'ex', 10), ...x(1, 'ex', 0), ...x(1, 'mer', 10)];
  h.caps = [
    { n: 'Oathbreaker Teach', v: [2170, 1250, 1250], p: [0, 0, 0] },
    { n: 'The Vile the Ghost', v: [820, 1520, 880], p: [0, 0, 0] },
    { n: 'Morgan Silver', v: [1160, 1100, 1140], p: [0, 0, 1] },
    { n: 'Morgan Skulltaker', v: [685, 1330, 685], p: [0, 0, 1] },
    { n: 'Walter Wytche', v: [1400, 720, 660], p: [0, 1, 0] },
  ];
  h.parts = { own: Object.fromEntries(Object.values(PARTS).flat().map((p) => [p[0], true])), pct: [5, 5, 8], ch: 0, cc, totem: false };
  return h;
}
