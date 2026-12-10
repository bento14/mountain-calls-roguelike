// The seeded mountain pass: nine connected regions, the winding trail between
// them, the clue stone, the gear, the foes and the quest's target. One seed,
// one mountain: the same seed always builds the same pass.
import { CROSSING, FOES, GEAR, GRID, QUESTS, REGIONS } from './config.js';
import { createRandom } from './random.js';

const WALL = '#';
const TRAIL = ',';

function regionById(id) {
  return REGIONS.find((r) => r.id === id);
}

function centre(region) {
  return { x: region.x + Math.floor(region.w / 2), y: region.y + Math.floor(region.h / 2) };
}

export function regionAt(x, y) {
  for (const region of REGIONS) {
    if (x >= region.x && x < region.x + region.w && y >= region.y && y < region.y + region.h) return region.id;
  }
  return 0;
}

/** Build the whole pass for a seed. Returns { tiles, shrine, clue, items, foes, target, quest, chasm, links }. */
export function buildPass(seed) {
  const rng = createRandom(seed);
  const quest = QUESTS[seed % QUESTS.length];
  const tiles = [];
  for (let y = 0; y < GRID.rows; y += 1) tiles.push(new Array(GRID.cols).fill(WALL));

  // Carve the nine regions.
  for (const region of REGIONS) {
    for (let y = region.y; y < region.y + region.h; y += 1) {
      for (let x = region.x; x < region.x + region.w; x += 1) tiles[y][x] = region.floor;
    }
  }

  // Scatter a little texture: rocks in the quarry, mist by the lake, snowdrifts.
  for (const region of REGIONS) {
    const count = region.id === 3 ? 10 : region.id === 4 ? 8 : 4;
    for (let i = 0; i < count; i += 1) {
      const x = region.x + 1 + rng.int(region.w - 2);
      const y = region.y + 1 + rng.int(region.h - 2);
      if (tiles[y][x] === region.floor) {
        tiles[y][x] = region.id === 4 ? '\u2248' : region.id === 3 ? '#' : region.floor;
      }
    }
  }

  // Cursed ground: a patch in the Wind Gap that bites without the Iron Charm.
  const gap = regionById(7);
  for (let i = 0; i < 14; i += 1) {
    const x = gap.x + 2 + rng.int(gap.w - 4);
    const y = gap.y + 1 + rng.int(gap.h - 2);
    if (tiles[y][x] === '.') tiles[y][x] = '\u2020';
  }

  // Carve the trail between regions in crossing order, centre to centre.
  const links = [];
  for (let i = 0; i < CROSSING.length - 1; i += 1) {
    const a = centre(regionById(CROSSING[i]));
    const b = centre(regionById(CROSSING[i + 1]));
    const path = carveCorridor(tiles, a, b);
    links.push({ from: CROSSING[i], to: CROSSING[i + 1], path });
  }

  // The chasm: the trail from the Shrine Steps down to the Wind Gap crosses a
  // gap in the rock. Without the Rope it cannot be crossed.
  const chasmLink = links.find((l) => l.from === 6 && l.to === 7);
  const chasm = [];
  if (chasmLink) {
    const mid = chasmLink.path[Math.floor(chasmLink.path.length / 2)];
    for (const [dx, dy] of [[0, -1], [0, 0], [0, 1]]) {
      const x = mid.x + dx;
      const y = mid.y + dy;
      if (tiles[y] && tiles[y][x] === TRAIL) {
        tiles[y][x] = '~';
        chasm.push({ x, y });
      }
    }
  }

  const occupied = new Set();
  const key = (x, y) => `${x},${y}`;
  function freeFloor(regionId, margin = 1) {
    const region = regionById(regionId);
    for (let tries = 0; tries < 200; tries += 1) {
      const x = region.x + margin + rng.int(region.w - margin * 2);
      const y = region.y + margin + rng.int(region.h - margin * 2);
      const t = tiles[y][x];
      if ((t === '.' || t === '*' || t === ',') && !occupied.has(key(x, y))) {
        occupied.add(key(x, y));
        return { x, y };
      }
    }
    return centre(region);
  }

  // The shrine where the run starts and, the quest done, must end.
  const shrine = centre(regionById(1));
  occupied.add(key(shrine.x, shrine.y));

  // The clue stone, early in the pass, tells the truth about the quest.
  const cluePos = freeFloor(2);
  const clue = { x: cluePos.x, y: cluePos.y, found: false, text: quest.clue };

  // Gear, each in the region where it belongs.
  const gearSpots = [
    ['rope', 3], ['lantern', 2], ['cloak', 6], ['charm', 5], ['spear', 7],
    ['torch', 2], ['torch', 5], ['ration', 1], ['ration', 4], ['ration', 8],
  ];
  const items = gearSpots.map(([kind, regionId]) => {
    const at = freeFloor(regionId);
    return { x: at.x, y: at.y, kind, name: GEAR[kind].name, glyph: GEAR[kind].glyph, taken: false };
  });

  // The quest's target, at the Summit.
  const targetPos = freeFloor(9);
  const target = { x: targetPos.x, y: targetPos.y, kind: quest.key, glyph: quest.targetGlyph, name: quest.targetName };

  // Foes, lurking off the trail.
  const foeSpots = [
    ['goat', 1], ['goat', 2], ['goat', 5],
    ['bat', 3], ['bat', 6], ['bat', 7],
    ['wolf', 7], ['wolf', 8],
  ];
  const foes = foeSpots.map(([kind, regionId]) => {
    const at = freeFloor(regionId);
    return { x: at.x, y: at.y, kind, name: FOES[kind].name, hp: FOES[kind].hp, alive: true };
  });
  if (quest.key === 'beast') {
    const at = freeFloor(9);
    foes.push({ x: at.x, y: at.y, kind: 'beast', name: FOES.beast.name, hp: FOES.beast.hp, alive: true });
  } else {
    const at = freeFloor(9);
    foes.push({ x: at.x, y: at.y, kind: 'wolf', name: FOES.wolf.name, hp: FOES.wolf.hp, alive: true });
  }

  // For the Beast quest the Beast itself is the target: no separate marker.
  if (quest.key === 'beast') {
    const beast = foes.find((f) => f.kind === 'beast');
    target.x = beast.x;
    target.y = beast.y;
  }

  return { tiles, shrine, clue, items, foes, target, quest, chasm, links, rng };
}

/** Carve an L-shaped trail from a to b, returning the tiles carved. */
function carveCorridor(tiles, a, b) {
  const path = [];
  let x = a.x;
  let y = a.y;
  const stepX = b.x > a.x ? 1 : -1;
  while (x !== b.x) {
    if (tiles[y][x] === WALL) tiles[y][x] = TRAIL;
    path.push({ x, y });
    x += stepX;
  }
  const stepY = b.y > a.y ? 1 : -1;
  while (y !== b.y) {
    if (tiles[y][x] === WALL) tiles[y][x] = TRAIL;
    path.push({ x, y });
    y += stepY;
  }
  path.push({ x: b.x, y: b.y });
  return path;
}
