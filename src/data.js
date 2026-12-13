'use strict';
/* TIDELINE data: 5 depth bands, 24 species, 3 lures, shop tiers.
   Every number in the title and countline is read from these tables. */

// Band 1 is the shallow shelf by the dock, band 5 the abyss floor.
// The tide drains bands in order 1 -> 5, one every 30 seconds.
const BANDS = [
  { n: 1, name: 'SHALLOW', depth: '0-4m',   water: '#3fa7a0', deep: '#2b7f7c', ink: '#eafffa' },
  { n: 2, name: 'KELP',    depth: '4-9m',   water: '#2b7f8c', deep: '#1d5f6e', ink: '#eafffa' },
  { n: 3, name: 'REEF',    depth: '9-15m',  water: '#1d5f7a', deep: '#14455e', ink: '#eaf6ff' },
  { n: 4, name: 'GLOOM',   depth: '15-24m', water: '#123f5e', deep: '#0c2d47', ink: '#dcecff' },
  { n: 5, name: 'ABYSS',   depth: '24-40m', water: '#0a2742', deep: '#061a30', ink: '#ffe9a8' },
];

// [name, home band, rarity, base kg, base coins, body colour, belly colour, size px]
const SPECIES_ROWS = [
  ['Mudskipper',   1, 'common', 0.2,   6, '#8a9a5b', '#d8e2b0', 34],
  ['Harbor Sprat', 1, 'common', 0.3,   8, '#9fb6c3', '#e8f2f5', 36],
  ['Glass Minnow', 1, 'common', 0.2,  10, '#bfe3dd', '#ffffff', 32],
  ['Sand Dab',     1, 'common', 0.6,  14, '#c2a878', '#eadfc0', 44],
  ['Tidepool Goby',1, 'rare',   0.4,  38, '#e08a4c', '#ffd9a8', 36],
  ['Kelp Perch',   2, 'common', 0.8,  22, '#5b8c4a', '#cfe6a8', 48],
  ['Brine Eel',    2, 'common', 1.1,  28, '#4a6b8c', '#b8cfe0', 62],
  ['Lantern Smelt',2, 'common', 0.5,  26, '#d9c25a', '#fff3b0', 40],
  ['Weed Wrasse',  2, 'rare',   1.4,  64, '#3fa08c', '#a8e6d5', 52],
  ['Copper Bream', 2, 'rare',   1.8,  78, '#b87333', '#f0c8a0', 56],
  ['Reef Snapper', 3, 'common', 2.2,  55, '#c94f4f', '#f5c6c6', 60],
  ['Stone Grouper',3, 'common', 3.4,  72, '#6b6f7a', '#c9ccd4', 68],
  ['Coral Trout',  3, 'rare',   2.6, 120, '#e06a8c', '#ffd0dd', 62],
  ['Sailfin Pike', 3, 'rare',   3.0, 135, '#4a7ab8', '#c0d8f5', 72],
  ['Old Ledger Cod',3,'rare',   4.2, 160, '#7a8c5b', '#dde6c0', 74],
  ['Gloom Ray',    4, 'common', 5.5, 140, '#5b5b8c', '#c0c0e0', 84],
  ['Velvet Shark', 4, 'rare',   6.8, 240, '#3a4a5e', '#a8bccf', 92],
  ['Moon Jellyfish',4,'rare',   1.2, 210, '#c9a8e6', '#f0e0ff', 58],
  ['Ironjaw',      4, 'rare',   7.5, 290, '#8c4a3a', '#e0b8a8', 88],
  ['Widow Angler', 5, 'abyssal',3.8, 420, '#2b2b3e', '#8c8ca8', 70],
  ['Coinfin Koi',  5, 'abyssal',2.4, 520, '#e6b93d', '#fff0b8', 64],
  ['Tide Leviathan',5,'abyssal',18.0,760, '#14455e', '#7ab8c9', 120],
  ['Glass Leviathan',5,'abyssal',9.5,640, '#a8d8e6', '#ffffff', 100],
  ['The Last Band King',5,'abyssal',12.5,999,'#7a2b4f','#f5c0d8',108],
];

const SPECIES = SPECIES_ROWS.map((r, i) => ({
  id: i, name: r[0], band: r[1], rarity: r[2], kg: r[3], coins: r[4],
  body: r[5], belly: r[6], size: r[7],
}));

// One lure per depth family. A lure only hooks fish in its own bands,
// so the draining tide forces lure swaps as the day runs down.
const LURES = [
  { id: 0, name: 'FOAM FLY',   bands: [1, 2], colour: '#ffd94d', blurb: 'bands 1-2' },
  { id: 1, name: 'KELP SPOON', bands: [2, 3, 4], colour: '#7ee08c', blurb: 'bands 2-4' },
  { id: 2, name: 'ABYSS JIG',  bands: [4, 5], colour: '#ff7ab8', blurb: 'bands 4-5' },
];

const SHOP = [
  { id: 'rod',  name: 'LONG ROD',    price: 300, max: 3, blurb: '+cast range, +reel speed' },
  { id: 'line', name: 'STEEL LINE',  price: 260, max: 3, blurb: '+tension before snap' },
  { id: 'luck', name: 'LUCKY HOOK',  price: 340, max: 3, blurb: '+rare bite chance' },
];

const DAY_SECONDS = 150;      // 5 bands x 30s
const BAND_SECONDS = 30;
const RARITY_COLOUR = { common: '#bfe3dd', rare: '#ffd94d', abyssal: '#ff7ab8' };
