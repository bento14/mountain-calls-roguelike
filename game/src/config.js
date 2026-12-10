// Every tuning number, colour and piece of text in one place. The map is a fixed
// 78 x 30 ASCII grid; the renderer scales it to the canvas, so no rule below
// depends on the window size. The game is turn-based: one keypress, one turn.

export const GRID = { cols: 78, rows: 30 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

// The nine regions, laid out 3 x 3, crossed in a winding order: 1 2 3, then
// 6 5 4, then 7 8 9. Each region is a rectangle of open ground inside rock.
export const REGIONS = [
  { id: 1, name: 'Foothills', x: 1, y: 1, w: 24, h: 8, floor: '.', flavor: 'goat bells' },
  { id: 2, name: 'Pinewood', x: 27, y: 1, w: 24, h: 8, floor: '.', flavor: 'pine scent' },
  { id: 3, name: 'Old Quarry', x: 53, y: 1, w: 24, h: 8, floor: '.', flavor: 'cut stone' },
  { id: 4, name: 'Mist Lake', x: 53, y: 11, w: 24, h: 8, floor: '.', flavor: 'cold mist' },
  { id: 5, name: 'Goat Track', x: 27, y: 11, w: 24, h: 8, floor: ',', flavor: 'loose scree' },
  { id: 6, name: 'Shrine Steps', x: 1, y: 11, w: 24, h: 8, floor: '.', flavor: 'old shrines' },
  { id: 7, name: 'Wind Gap', x: 1, y: 21, w: 24, h: 8, floor: '.', flavor: 'howling wind' },
  { id: 8, name: 'Ice Field', x: 27, y: 21, w: 24, h: 8, floor: '*', flavor: 'biting cold' },
  { id: 9, name: 'The Summit', x: 53, y: 21, w: 24, h: 8, floor: '.', flavor: 'thin air' },
];

// The order the pass is crossed: region ids in walking order.
export const CROSSING = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const PLAYER = { maxHp: 12, power: 2 };

export const FOES = {
  goat: { glyph: 'g', name: 'mountain goat', hp: 2, power: 1, color: '#d8c9a3' },
  bat: { glyph: 'b', name: 'cave bat', hp: 2, power: 1, color: '#b39ddb' },
  wolf: { glyph: 'w', name: 'snow wolf', hp: 4, power: 2, color: '#9fb3c8' },
  beast: { glyph: 'B', name: 'the Ridge Beast', hp: 4, power: 3, color: '#e5534b' },
};

export const GEAR = {
  rope: { glyph: 'r', name: 'Rope', line: 'cross the chasm at the Wind Gap' },
  lantern: { glyph: 'l', name: 'Lantern', line: 'see in the dark and sneak unseen' },
  cloak: { glyph: 'c', name: 'Warm Cloak', line: 'stand the cold of the Ice Field' },
  charm: { glyph: 'h', name: 'Iron Charm', line: 'stand on cursed ground unharmed' },
  spear: { glyph: 's', name: 'Beast-bane Spear', line: 'wound the Ridge Beast' },
  torch: { glyph: 't', name: 'Torch', line: 'drive off bats and goats (one use)' },
  ration: { glyph: '+', name: 'Ration', line: 'heal 4, or feed a wolf or the Beast' },
};

export const QUESTS = [
  {
    key: 'relic',
    title: 'Recover the Sun Relic',
    targetGlyph: '\u2666',
    targetName: 'Sun Relic',
    clue: 'The relic sleeps beneath the Summit cairn.',
    take: 'You lift the Sun Relic. It is warm as a coal.',
    done: 'Relic recovered. Carry it home to the shrine.',
  },
  {
    key: 'curse',
    title: 'Break the Curse',
    targetGlyph: '\u03a9',
    targetName: 'Cursed Bell',
    clue: 'Ring the Cursed Bell at the Summit — but only with the Iron Charm.',
    take: 'The bell rings once. The curse breaks like ice.',
    done: 'Curse broken. Carry the news home to the shrine.',
  },
  {
    key: 'beast',
    title: 'Drive Out the Beast',
    targetGlyph: 'B',
    targetName: 'Ridge Beast',
    clue: 'The Beast fears the Spear — or a full belly.',
    take: 'The Beast is gone from the pass.',
    done: 'Beast driven out. Carry the news home to the shrine.',
  },
];

export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#161a23',
  border: '#2c3444',
  text: '#e8e4d8',
  muted: '#8b93a3',
  dim: '#5a6272',
  player: '#ffd54f',
  wall: '#4a5262',
  floor: '#9aa3b2',
  trail: '#7d7466',
  snow: '#cfe3ef',
  chasm: '#3d6b8e',
  cursed: '#9b7ec8',
  mist: '#6f7d8c',
  quest: '#f2c94c',
  danger: '#e5534b',
  good: '#7bc47f',
  accent: '#4fc3f7',
};

export const FONT = '"DejaVu Sans Mono", "Courier New", monospace';

export const BEST_KEY = 'mountain-calls.best';
