// Data from Kags' Player Owned Ports guide: https://runescape.wiki/w/User:Kags (V7, viewed on 29 December 2026).
import type { Amounts, CrewType } from './tables.ts';

export const KAGS = 'https://runescape.wiki/w/User:Kags';
/** part = name in PARTS, so a ship part is only tracked in one place. */
export type Upgrade = { n: string; c: Amounts; part?: string; extra?: [en: string, nl: string] };
export type Region = { n: string; u: Upgrade[] };

/** r = the resource of the region. Row: name, chimes, amount of r, and sometimes another resource or an explanation. */
type Row = [name: string, chimes: number, r: number, more?: { c?: Amounts; part?: string; extra?: [en: string, nl: string] }];
const region = (n: string, r: string, rows: Row[]): Region => ({
  n,
  u: rows.map(([name, chimes, amount, m]) => ({
    n: name,
    c: { ...(chimes ? { chimes: -chimes } : {}), ...(m?.c ?? {}), [r]: -amount },
    ...(m?.part ? { part: m.part } : {}),
    ...(m?.extra ? { extra: m.extra } : {}),
  })),
});
const p = (part: string) => ({ part });

/** All upgrades in the order Kags recommends. Crew isn't included, that belongs to the crew goal. */
export const REGIONS: Region[] = [
  region('The Arc', 'bamboo', [
    ['Sturdy Rudder', 60, 20], ['Refitted Office', 0, 150], ['Small Crate of Food', 100, 60], ['Single Cannon', 140, 100],
    ['Sturdy Rigging', 140, 100], ['Reinforced Hull', 200, 180], ['Polished Figurehead', 100, 60], ['Sturdy Ram', 100, 60],
    ['Large Crate of Food', 140, 100], ['Sleek Hull', 200, 180], ['Refitted Warehouse', 200, 80], ['Refitted Shipwright', 0, 100], ['Refitted Bar', 0, 120],
  ]),
  region('The Skull', 'gunpowder', [
    ['Polished Rudder', 600, 200], ['Entwined Rigging', 800, 300], ['Small Crate of Riches', 800, 300], ['Cannon x2', 800, 300],
    ['Golden Hull', 1000, 400], ['Enchanted Figurehead', 800, 250], ['Reinforced Ram', 800, 250], ['Battle Hull', 1000, 400],
    ['Renovated Warehouse', 1200, 500], ['Renovated Shipwright', 0, 2000], ['Refitted Lodgings', 0, 1500],
  ]),
  region('The Hook', 'slate', [
    ['Gilded Rudder', 1200, 300], ['Heavy Cannon x2', 1600, 500], ['Oxskin Rigging', 1600, 500], ['Large Crate of Riches', 1600, 500],
    ['Hull of Tides', 2000, 700], ['Armoured Hull', 2000, 700], ['Skeletal Figurehead', 1600, 400], ['Armoured Ram', 1600, 400],
    ['Renovated Office', 0, 4000, { c: { bamboo: -3000 }, extra: ['Gives your third ship', 'Geeft je derde schip'] }],
    ['Refitted Workshop', 0, 500, { c: { bamboo: -2000 }, extra: ['Gives a bank and lets you make products', 'Geeft een bank en het maken van producten'] }],
    ['Refurbished Warehouse', 2000, 1000], ['Renovated Bar', 0, 1000, { c: { bamboo: -600 } }], ['Renovated Lodgings', 0, 3000, { c: { bamboo: -1000 } }],
  ]),
  region('The Scythe', 'cherrywood', [
    ['Enchanted Rudder', 2400, 500], ['Eastern Artefacts', 3000, 800], ['Cannon x3', 3000, 800], ['Ornate Rigging', 3000, 800],
    ['War Hull', 4000, 1200], ['Hull of Storms', 4000, 1200], ['Ghostly Figurehead', 3500, 700], ['Battle Ram', 3500, 700],
    ['Spacious Warehouse', 3000, 2000], ['Refurbished Bar', 0, 2000, { c: { slate: -1000 } }], ['Nautical Shipwright', 0, 5000],
    ['Daredevil Lodgings', 0, 3000, { c: { bamboo: -2000 } }],
  ]),
  region('The Bowl', 'jade', [
    ['Skeletal Rudder', 3000, 800], ['Hull of Glory', 8000, 1800], ['Eastern Treasures', 6000, 1500], ['Cannon x4', 6000, 1500],
    ['Whaleskin Rigging', 6000, 1500], ['Refurbished Office', 0, 10000, { c: { cherrywood: -8000 }, extra: ['Gives your fourth ship', 'Geeft je vierde schip'] }],
    ['Storm Rider Hull', 8000, 1800], ['War Ram', 7000, 1000], ['Intrepid Figurehead', 7000, 1000], ['Pristine Warehouse', 8000, 4000],
    ['Luxurious Bar', 0, 5000, { c: { cherrywood: -3000 } }], ['Renovated Workshop', 0, 6000, { c: { cherrywood: -3000 } }],
  ]),
  region('The Pincers', 'steel', [
    ['Rudder That Parts the Seas', 6000, 2000], ['Heavy Cannon x4', 12000, 3000], ['Dragonskin Rigging', 12000, 3000], ['Eastern Relics', 12000, 3000],
    ['Golden Katana Hull', 15000, 5000, p('Golden Katana')], ['Blazing Lantern Hull', 15000, 5000, p('Blazing Lantern')],
    ['Spitfire Cannon', 10000, 2600], ['Inspiring Figurehead', 10000, 2600], ['Imperial Warehouse', 15000, 10000],
    ['Luxurious Lodgings', 0, 6000, { c: { slate: -3000 } }], ['Refurbished Workshop', 0, 10000, { c: { cherrywood: -5000 } }],
    ['Luxurious Shipwright', 0, 6000, { c: { jade: -3000 } }],
  ]),
  region('The Loop', 'terracotta', [
    ['Mist-Dancing Rudder', 8500, 2500], ['Overwhelmingly Large Cannon x4', 15000, 3500, p('Overwhelmingly Large Cannon')],
    ['Blackwater Hull', 30000, 5000, p('Blackwater')], ['Figurehead of the Spires', 15000, 2950, p('Figurehead of the Spires')],
    ['Opulent Bar', 0, 5000, { c: { steel: -5000 } }], ['Dynastic Warehouse', 25000, 15000],
  ]),
  region('The Shield', 'azure', [
    ['Tengu Rudder', 10500, 3100], ['Fineglow Lanterns', 18000, 4150, p('Fineglow Lanterns')], ['Bladewing Rigging', 18000, 4150, p('Bladewing Rigging')],
    ['Shimmering Azure Hull', 30000, 6000, p('Shimmering Azure')], ['Ram of the Bladewing', 21000, 3100, p('Ram of the Bladewing')],
    ['Sovereign Warehouse', 50000, 20000], ['Ostentatious Bar', 0, 5000, { extra: ['8% higher chance of two adventurers', '8% meer kans op twee adventurers'] }],
    ['Ostentatious Shipwright', 0, 10000], ['Fearless Lodgings', 0, 10000], ['Revamped Workshop', 0, 20000], ['Legendary Portal', 0, 25000],
  ]),
];
export const LAST_REGION = REGIONS.length - 1;

/** The crew Kags recommends for the end: exactly 25 in total. */
export const FINAL_CREW: Partial<Record<CrewType, number>> = { zh: 6, gu: 6, st: 6, mer: 4, ex: 3 };
/** Number of captains per speciality (morale, combat, seafaring), with at least GOOD_CAPTAIN in that stat. */
export const FINAL_CAPTAINS = [2, 1, 2] as const;
export const GOOD_CAPTAIN = 2100;

/** Three adventurer icons per trade good. Each icon costs 1,000 chimes. */
export const ICONS: Record<string, [adventurer: string, amount: number][]> = {
  bones: [['Biologist', 2], ['Missionary', 1]],
  chi: [['Tengu', 2], ['Occultist', 1]],
  spices: [['Assassin', 2], ['Chef', 1]],
  lacquer: [['Convict', 2], ['Exile', 1]],
  plate: [['Whaler', 2], ['Memory', 1]],
  pearls: [['Chef', 1], ['Trapper', 1], ['Architect', 1]],
  koi: [['Architect', 2], ['Trapper', 1]],
};
/** The normal trade good voyages of The Shield. When one is out, it is better to focus on another region. */
export const SHIELD_GOODS: ReadonlySet<string> = new Set(['Obsidian Chi', 'Ancient Bonus', 'Pinching Spice', 'A Lacquer Respect', 'Black Stone Fortress', 'Pearls In The East', 'The Swarm']);

/** Sailing time in hours at top speed in The Shield. Trade goods take half as long again. The Totem of Navigation takes 15% off. */
export const HOURS = { normal: 640 / 60, goods: 960 / 60, totem: 0.85 };
/** Boosts of +10% per stat (morale, combat, seafaring), at most three of each per ship. */
export const BOOSTS = ['Ration Pack', 'Powder Keg', "Seasinger's Bottled Cry"] as const;
export const MAX_BOOST = 3;

/** Weekly tasks: [key, English, Dutch]. The week restarts on Wednesday at 00:00 UTC. */
export const WEEK: [key: string, en: string, nl: string][] = [
  ['meg', 'Give Meg advice', 'Meg advies geven'],
  ['felix', 'Check what Felix sells', 'Kijken wat Felix verkoopt'],
  ['at1', 'Advance Time, 1 of 3', 'Advance Time, 1 van 3'],
  ['at2', 'Advance Time, 2 of 3', 'Advance Time, 2 van 3'],
  ['at3', 'Advance Time, 3 of 3', 'Advance Time, 3 van 3'],
];
