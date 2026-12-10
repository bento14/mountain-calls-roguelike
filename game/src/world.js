// The game state and its turns: movement, pickups, the clue, the quest, the
// hazards, the foes, the changed pass on the way back, and how a run ends.
import { FOES, GEAR, PLAYER, REGIONS } from './config.js';
import { buildPass, regionAt } from './pass.js';
import { resolveChoice, useItemOption } from './encounter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ENCOUNTER = 'encounter';
export const SCREEN_OVER = 'over';

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** Breadth-first path over walkable tiles; used by the shot scenes and the change check. */
export function findPath(world, from, to, hasRope) {
  const key = (x, y) => `${x},${y}`;
  const prev = new Map();
  const queue = [from];
  prev.set(key(from.x, from.y), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let node = cur;
      while (node) {
        path.unshift(node);
        node = prev.get(key(node.x, node.y));
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (prev.has(key(nx, ny))) continue;
      if (!walkable(world, nx, ny, hasRope)) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function walkable(world, x, y, hasRope) {
  const tiles = world.pass.tiles;
  if (y < 0 || y >= tiles.length || x < 0 || x >= tiles[0].length) return false;
  const t = tiles[y][x];
  if (t === '#') return false;
  if (t === '~' && !hasRope) return false;
  return true;
}

function foeAt(world, x, y) {
  return world.pass.foes.find((f) => f.alive && f.x === x && f.y === y) ?? null;
}

export function createWorld(seed) {
  const pass = buildPass(seed);
  return {
    seed,
    pass,
    player: {
      x: pass.shrine.x, y: pass.shrine.y, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp,
      gear: new Set(), turns: 0, questDone: false,
    },
    screen: SCREEN_TITLE,
    encounterFoe: null,
    changed: false,
    messages: [`Seed ${seed}. ${pass.quest.title}. Find the clue in the Pinewood.`],
    outcome: '',
    best: 0,
  };
}

export function regionName(world, x, y) {
  const id = regionAt(x, y);
  const region = REGIONS.find((r) => r.id === id);
  return region ? `${id} — ${region.name}` : 'the rock';
}

function say(world, line) {
  world.messages.push(line);
  if (world.messages.length > 4) world.messages.shift();
}

function damage(world, amount, cause) {
  world.player.hp -= amount;
  if (world.player.hp <= 0) {
    world.player.hp = 0;
    die(world, cause);
  }
}

function die(world, cause) {
  const region = regionName(world, world.player.x, world.player.y);
  const quest = world.pass.quest;
  const done = world.player.questDone ? ' The quest was done; the mountain keeps the tale.' : ` The ${quest.targetName} is still out there.`;
  world.outcome = `You died in ${region} — ${cause}.${done} The run ends after ${world.player.turns} turns.`;
  world.screen = SCREEN_OVER;
}

function win(world) {
  const quest = world.pass.quest;
  world.outcome = `THE PASS IS CROSSED. ${quest.done} You stand at the shrine in ${world.player.turns} turns, alive. The mountain lets you go — this time.`;
  world.screen = SCREEN_OVER;
}

/** The pass changes once the quest is done: the old road falls, a new track opens. */
export function changePass(world) {
  if (world.changed) return;
  const tiles = world.pass.tiles;
  // Rubble falls on the road between the Goat Track and the Shrine Steps.
  tiles[15][25] = '#';
  tiles[15][26] = '#';
  // A goat track opens: down the west edge of the Ice Field, into the Wind Gap.
  for (let y = 16; y <= 25; y += 1) {
    if (tiles[y][26] === '#') tiles[y][26] = ',';
  }
  tiles[25][25] = ',';
  // Mist rolls into the lake; new wolves prowl the changed pass.
  const mist = [[60, 14], [66, 16], [70, 12], [58, 17]];
  for (const [x, y] of mist) if (tiles[y][x] === '.') tiles[y][x] = '\u2248';
  const spots = [{ x: 40, y: 15 }, { x: 12, y: 24 }];
  for (const at of spots) {
    world.pass.foes.push({ x: at.x, y: at.y, kind: 'wolf', name: FOES.wolf.name, hp: FOES.wolf.hp, alive: true });
  }
  world.changed = true;
  say(world, 'THE PASS HAS CHANGED — rubble blocks the old road; a goat track opens.');
  // Never strand the player: if the shrine is cut off, clear the rubble.
  const path = findPath(world, { x: world.player.x, y: world.player.y }, world.pass.shrine, true);
  if (!path) {
    tiles[15][25] = ',';
    tiles[15][26] = ',';
    say(world, 'The rubble shifts — the old road holds, barely.');
  }
}

function hazards(world) {
  const p = world.player;
  const region = regionAt(p.x, p.y);
  if (region === 8 && !p.gear.has('cloak') && p.turns % 4 === 0) {
    say(world, 'The Ice Field cold bites through you.');
    damage(world, 1, 'the cold of the Ice Field');
  }
  const tile = world.pass.tiles[p.y][p.x];
  if (tile === '\u2020' && !p.gear.has('charm')) {
    say(world, 'The cursed ground burns your feet.');
    damage(world, 1, 'the curse in the ground');
  }
}

function moveFoes(world) {
  const p = world.player;
  for (const foe of world.pass.foes) {
    if (!foe.alive || foe.kind === 'beast' || foe.wary > 0) {
      if (foe.wary > 0) foe.wary -= 1;
      continue;
    }
    const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (dist > 5 || dist <= 1) continue;
    const dx = Math.sign(p.x - foe.x);
    const dy = Math.sign(p.y - foe.y);
    const tries = Math.abs(p.x - foe.x) >= Math.abs(p.y - foe.y)
      ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
    for (const [sx, sy] of tries) {
      const nx = foe.x + sx;
      const ny = foe.y + sy;
      if (!walkable(world, nx, ny, true)) continue;
      if (foeAt(world, nx, ny) || (nx === p.x && ny === p.y)) continue;
      foe.x = nx;
      foe.y = ny;
      break;
    }
    if (Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y) === 1) {
      say(world, `${foe.name} lunges at you for ${FOES[foe.kind].power}.`);
      damage(world, FOES[foe.kind].power, `a ${foe.name}`);
    }
  }
}

function questTargetAt(world, x, y) {
  const t = world.pass.target;
  return t.x === x && t.y === y ? t : null;
}

/** One keyboard turn: move, or open an encounter. Returns true when a turn passed. */
export function step(world, direction) {
  if (world.screen !== SCREEN_PLAY) return false;
  const [dx, dy] = DIRS[direction] ?? [0, 0];
  if (dx === 0 && dy === 0) return false;
  const p = world.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  const foe = foeAt(world, nx, ny);
  if (foe) {
    world.encounterFoe = foe;
    world.screen = SCREEN_ENCOUNTER;
    say(world, `A ${foe.name} bars the way. Choose.`);
    return false;
  }
  if (!walkable(world, nx, ny, p.gear.has('rope'))) {
    const tile = world.pass.tiles[ny]?.[nx];
    if (tile === '~') say(world, 'The chasm yawns below. The Rope would let you cross.');
    else if (tile === '#') say(world, 'Solid rock. No way through.');
    return false;
  }
  p.x = nx;
  p.y = ny;
  p.turns += 1;

  // Pick up gear.
  for (const item of world.pass.items) {
    if (!item.taken && item.x === nx && item.y === ny) {
      item.taken = true;
      p.gear.add(item.kind);
      if (item.kind === 'ration') {
        say(world, 'Picked up a Ration — press E to eat it (+4), or offer it to a wolf.');
      } else {
        say(world, `Picked up ${item.name} — ${GEAR[item.kind].line}.`);
      }
    }
  }
  // The clue stone.
  const clue = world.pass.clue;
  if (!clue.found && clue.x === nx && clue.y === ny) {
    clue.found = true;
    say(world, `Carved stone: "${clue.text}"`);
  }
  // The quest's target.
  const target = questTargetAt(world, nx, ny);
  if (target && !p.questDone) {
    const quest = world.pass.quest;
    if (quest.key === 'relic') {
      p.questDone = true;
      say(world, quest.take);
      changePass(world);
    } else if (quest.key === 'curse') {
      if (p.gear.has('charm')) {
        p.questDone = true;
        say(world, quest.take);
        changePass(world);
      } else {
        say(world, 'The bell will not ring for you — the curse bites. You need the Iron Charm.');
        damage(world, 3, 'the Cursed Bell');
      }
    }
  }
  if (world.screen === SCREEN_OVER) return true;
  hazards(world);
  if (world.screen === SCREEN_OVER) return true;
  moveFoes(world);
  if (world.screen === SCREEN_OVER) return true;
  // Home, quest done: the run is won.
  if (p.questDone && p.x === world.pass.shrine.x && p.y === world.pass.shrine.y) win(world);
  return true;
}

/** Resolve the open encounter's chosen option. */
export function chooseEncounter(world, choice) {
  if (world.screen !== SCREEN_ENCOUNTER || !world.encounterFoe) return;
  const foe = world.encounterFoe;
  const p = world.player;
  const roll = world.pass.rng.next();
  const result = resolveChoice(choice, foe, p.gear, roll);
  for (const line of result.lines) say(world, line);
  if (result.itemUsed) p.gear.delete(result.itemUsed);
  if (result.foeGone) foe.alive = false;
  if (result.moved) {
    // Step back from the foe, up to two tiles, along open ground.
    const dx = Math.sign(p.x - foe.x);
    const dy = Math.sign(p.y - foe.y);
    for (let i = 0; i < 2; i += 1) {
      const nx = p.x + dx;
      const ny = p.y + dy;
      if (walkable(world, nx, ny, p.gear.has('rope')) && !foeAt(world, nx, ny)) {
        p.x = nx;
        p.y = ny;
      } else break;
    }
    p.turns += 1;
  }
  if (result.slipped) foe.wary = 3;
  if (result.questDone && !p.questDone) {
    p.questDone = true;
    say(world, world.pass.quest.take);
    changePass(world);
  }
  if (result.damage > 0) damage(world, result.damage, `a ${foe.name}`);
  if (world.screen !== SCREEN_OVER) {
    p.turns += 1;
    world.screen = SCREEN_PLAY;
    world.encounterFoe = null;
  }
}

/** Eat a carried Ration: +4 health. Returns true when one was eaten. */
export function eatRation(world) {
  const p = world.player;
  if (!p.gear.has('ration')) return false;
  if (p.hp >= p.maxHp) {
    say(world, 'You are already hale — save the Ration.');
    return false;
  }
  p.gear.delete('ration');
  p.hp = Math.min(p.maxHp, p.hp + 4);
  say(world, 'You eat the Ration. +4 health.');
  return true;
}

/** What the encounter menu should show for the open foe. */
export function encounterMenu(world) {
  const foe = world.encounterFoe;
  if (!foe) return null;
  return { foe, use: useItemOption(foe, world.player.gear) };
}
