// Source of requirements, costs and prices: RuneScape Wiki, 24 December 2026.
export type Stats = [morale: number, combat: number, seafaring: number];
export type Amounts = Record<string, number>;
export type CrewType = 'zh' | 'gu' | 'st' | 'ex' | 'mer' | 'ag';
export type Part = [name: string, morale: number, combat: number, seafaring: number];

/** Resources: [key, name]. */
export const RES: [string, string][] = [
  ["chimes","Chimes"],
  ["bamboo","Bamboo"],
  ["gunpowder","Gunpowder"],
  ["slate","Black slate"],
  ["cherrywood","Cherrywood"],
  ["jade","Jade"],
  ["steel","Stainless steel"],
  ["terracotta","Terracotta"],
  ["azure","Azure"],
];
/** Trade goods: [key, name]. */
export const GOODS: [string, string][] = [
  ["bones","Ancient bones"],
  ["plate","Plate"],
  ["spices","Spices"],
  ["lacquer","Lacquer"],
  ["chi","Chi"],
  ["pearls","Pearls"],
  ["koi","Koi scales"],
];
export const NM: Record<string, string> = Object.fromEntries([...RES, ...GOODS]);
export const MAX_GOOD = 250;
export const isG = (k: string): boolean => GOODS.some((g) => g[0] === k);

/** The Trader: [maximum per day, then the price each in the order of RES without chimes]. */
export const TR: Record<string, number[]> = {
  bones: [15,4583,3437,2750,2291,1718,1375,1100,859],
  plate: [10,3333,2500,2000,1666,1250,1000,800,625],
  spices: [15,6250,4687,3750,3125,2343,1875,1500,1171],
  lacquer: [10,6250,4687,3750,3125,2343,1875,1500,1171],
  chi: [10,6250,4687,3750,3125,2343,1875,1500,1171],
  pearls: [5,10000,7500,6000,5000,3750,3000,2400,1875],
  koi: [5,10000,7500,6000,5000,3750,3000,2400,1875],
};

/** Products: [key, trade good, amount needed, name, value in gp]. */
export type Product = [id: string, good: string, needed: number, name: string, value: number];
export const PROD: Product[] = [
  ["vamp","bones",10,"Scrimshaw of vampyrism",4691680],
  ["magic","bones",10,"Scrimshaw of magic",4130462],
  ["attack","bones",10,"Scrimshaw of attack",3536377],
  ["energy","bones",2,"Energy-gathering scrimshaw",747393],
  ["whopper","bones",4,"Whopper-baiting scrimshaw",1450957],
  ["tree","bones",2,"Tree-shaking scrimshaw",721500],
  ["rock","bones",4,"Rock-crushing scrimshaw",1413490],
  ["thelm","plate",30,"Tetsu helm",1189132],
  ["tlegs","plate",50,"Tetsu platelegs",1320724],
  ["tbody","plate",80,"Tetsu body",1476106],
  ["sail","spices",1,"Sailfish soup",40350],
  ["rock2","spices",1,"Rocktail soup",21276],
  ["dhood","lacquer",30,"Death Lotus hood",2227216],
  ["dchaps","lacquer",50,"Death Lotus chaps",4197165],
  ["dchest","lacquer",80,"Death Lotus chestplate",6049533],
  ["shood","chi",30,"Seasinger's hood",3055472],
  ["sbot","chi",50,"Seasinger's robe bottom",4422744],
  ["stop","chi",80,"Seasinger's robe top",5390771],
  ["ring","pearls",80,"Leviathan ring",189146],
  ["cape","koi",80,"Reefwalker's cape",68231],
];

/** Voyages: [name, morale, combat, seafaring, reward]. */
export type VoyageRow = [name: string, morale: number, combat: number, seafaring: number, reward: Amounts];
export const V: VoyageRow[] = [
  ["Ancient Bonus",0,20485,20485,{"bones":8}],
  ["Biologist: A Fine Expedition",20480,0,20480,{"bones":8}],
  ["Missionary: The Divine Claim",0,20480,20480,{"bones":8}],
  ["Obsidian Chi",17800,17800,17800,{"chi":8}],
  ["Occultist: An Arcane Bounty",20480,20480,0,{"chi":8}],
  ["Tengu: To the Skies!",35625,0,0,{"chi":8}],
  ["Missionary and Occultist: A Joint Acquisition",40000,0,0,{"chi":16}],
  ["A Lacquer Respect",35625,0,0,{"lacquer":8}],
  ["Convict: A Bank Heist",35625,0,0,{"lacquer":8}],
  ["Exile: Hidden Resources",0,0,35625,{"lacquer":8}],
  ["Assassin and Convict: A Joint Acquisition",0,40000,0,{"lacquer":16}],
  ["Pinching Spice",0,20480,20480,{"spices":40}],
  ["Assassin: To Gain through Death",0,35625,0,{"spices":40}],
  ["Black Stone Fortress",17800,17800,17800,{"plate":8}],
  ["Memory: Transmute the Salvage",20480,20480,0,{"plate":8}],
  ["Whaler: A Deep-Sea Discovery",0,0,35625,{"plate":8}],
  ["Chef: Can I Eat It?",20480,0,20480,{"spices":10,"pearls":6}],
  ["Trapper: The Hunt",0,20480,20480,{"pearls":6,"koi":2}],
  ["Architect: Pleasing to the Eye",0,20480,20480,{"pearls":4,"koi":4}],
  ["Pearls In The East",20485,20485,0,{"pearls":8}],
  ["The Swarm",20485,0,20485,{"koi":8}],
  ["Barmaid's Tip",14250,14250,14250,{"chimes":6830,"azure":720}],
  ["Adventurer, azure (morale)",28500,0,0,{"chimes":4920,"azure":560}],
  ["Adventurer, azure (combat)",0,28500,0,{"chimes":4920,"azure":560}],
  ["Adventurer, azure (seafaring)",0,0,28500,{"chimes":4920,"azure":560}],
  ["Supply and Demand (Tavi and Vynal)",11400,11400,11400,{"chimes":3825}],
  ["Bounty Hunter",0,25825,25825,{"chimes":3825,"azure":560}],
  ["Diplomacy",25825,0,25825,{"chimes":3825,"azure":560}],
  ["To the Rescue",25825,25825,0,{"chimes":3825,"azure":560}],
  ["For the Good of All",0,40000,0,{"chimes":3825,"azure":560}],
  ["Making Music",0,0,40000,{"chimes":3825,"azure":560}],
  ["No Time to Lose (Bladewing Crag)",40000,0,0,{"chimes":3825,"azure":560}],
  ["No Time to Lose (Isle of Adamant)",21375,21375,21375,{"chimes":3825,"azure":560}],
  ["A Feat of Seamanship",0,20480,20480,{"chimes":3280,"azure":360}],
  ["Expansion (Isle of Adamant)",20480,20480,0,{"chimes":3280,"azure":360}],
  ["Explore the Seas",20480,0,20480,{"chimes":3280,"azure":360}],
  ["First Contact",35625,0,0,{"chimes":3280,"azure":360}],
  ["Lanjahn the Slaver",0,35625,0,{"chimes":3280,"azure":360}],
  ["Smuggling Job (Blamed for Nothing)",0,0,35625,{"chimes":3280,"azure":360}],
  ["X Marks the Spot",17800,17800,17800,{"chimes":3280,"azure":360}],
  ["Azure Waters (Blamed for Nothing)",28500,0,0,{"chimes":2460,"azure":240}],
  ["The Obsidian Weapon",0,28500,0,{"chimes":2460,"azure":240}],
  ["She Is Adamant",0,0,28500,{"chimes":2460,"azure":240}],
  ["Bladewing Trouble",0,17100,17100,{"chimes":2460,"azure":240}],
  ["Gangplanks and Cannons",17100,17100,0,{"chimes":2460,"azure":240}],
  ["Sign It in Blood",17100,0,17100,{"chimes":2460,"azure":240}],
  ["Smuggling Job (Bladewing Crag)",14250,14250,14250,{"chimes":2460,"azure":240}],
  ["I Spy",27075,0,0,{"chimes":1640,"azure":160}],
  ["The Seven Great Toads",0,27075,0,{"chimes":1640,"azure":160}],
  ["Siege Mentality",0,0,27075,{"chimes":1640,"azure":160}],
  ["Expansion (Bladewing Crag)",16030,16030,0,{"chimes":1640,"azure":160}],
  ["Supply and Demand (Bladewing Crag)",16030,0,16030,{"chimes":1640,"azure":160}],
  ["The Spinning Octopus",0,16030,16030,{"chimes":1640,"azure":160}],
  ["Azure Waters (Bladewing Crag)",13350,13350,13350,{"chimes":1640,"azure":160}],
  ["Resourceful",25800,0,0,{"chimes":984,"azure":120}],
  ["Re-sail Value",0,25800,0,{"chimes":984,"azure":120}],
  ["Island Explorer",0,0,25800,{"chimes":984,"azure":120}],
  ["Escort Duty",0,14250,14250,{"chimes":984,"azure":120}],
  ["The Clinging Sands",14250,14250,0,{"chimes":984,"azure":120}],
  ["Memory: Life without Regrets",7500,7500,7500,{}],
  ["Tengu: Charity Begins at Home",15000,15000,15000,{}],
];

/** Crew: [name, base stats at level 0, cost]. */
export const CT: Record<CrewType, [name: string, base: Stats, cost: Amounts]> = {
  zh: ["Zhonghu Player",[2100,0,0],{"chimes":-8000,"azure":-850}],
  gu: ["Gu Bodyguard",[0,2100,0],{"chimes":-8000,"azure":-850}],
  st: ["Stargazer",[0,0,2100],{"chimes":-8000,"azure":-850}],
  ex: ["Kharidian Exile",[450,450,1450],{"chimes":-7000,"azure":-1500}],
  mer: ["Terracotta Merchant",[650,0,0],{"chimes":-5550,"terracotta":-1250}],
  ag: ["Azure Golem",[900,1100,0],{"chimes":-2500,"azure":-1500}],
};

/** Ship parts: r = ram, d = deck (two slots), h = hull. */
export const PARTS: Record<'r' | 'd' | 'h', Part[]> = {
  r: [
    ["Figurehead of the Spires",950,0,100],
    ["Ram of the Bladewing",0,1100,0],
  ],
  d: [
    ["Fineglow Lanterns",2000,0,0],
    ["Overwhelmingly Large Cannon",0,1750,0],
    ["Bladewing Rigging",0,0,2000],
  ],
  h: [
    ["Blazing Lantern",1400,500,500],
    ["Golden Katana",500,1400,500],
    ["Blackwater",850,750,1700],
    ["Shimmering Azure",1325,1325,1325],
  ],
};

/** Fixed daily tasks: [key, English, Dutch]. */
export const DAY: [key: string, en: string, nl: string][] = [
  ["ev","Collect ships one at a time and play the random event","Schepen één voor één binnenhalen en random event spelen"],
  ["bar","Bar: check the adventurers","Bar: adventurers bekijken"],
  ["tr","Check The Trader","The Trader bekijken"],
  ["cr","Use your crew rerolls","Crew rerolls gebruiken"],
  ["vr","Use your voyage rerolls","Voyage rerolls gebruiken"],
];
