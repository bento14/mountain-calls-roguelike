// The screenshot scenes behind ?shot=cover|gear|return|end. Each one plays the
// real rules forward from a fresh world, steered by breadth-first paths to
// real targets, so every frame is what a short game really looks like and the
// same seed always gives the same frame.
import { SCREEN_ENCOUNTER, SCREEN_OVER, SCREEN_PLAY, chooseEncounter, eatRation, findPath, step } from './world.js';

const MAX_STEPS = 6000;

function hasRope(world) {
  return world.player.gear.has('rope');
}

function dirTo(from, to) {
  if (to.x > from.x) return 'right';
  if (to.x < from.x) return 'left';
  if (to.y > from.y) return 'down';
  return 'up';
}

/**
 * Walk the player to `to` along real turns. Encounters on the way are fought,
 * and a Ration is eaten when health runs low. With stopOnEncounter, an
 * encounter opening ends the drive at once, unresolved.
 * Returns 'arrived', 'blocked', 'over', 'encounter' or 'timeout'.
 */
export function driveTo(world, to, options = {}) {
  let guard = 0;
  while (guard < MAX_STEPS) {
    guard += 1;
    if (world.screen === SCREEN_OVER) return 'over';
    if (world.screen === SCREEN_ENCOUNTER) {
      if (options.stopOnEncounter) return 'encounter';
      chooseEncounter(world, 'fight');
      continue;
    }
    const p = world.player;
    if (p.hp <= 6 && p.gear.has('ration')) eatRation(world);
    if (p.x === to.x && p.y === to.y) return 'arrived';
    // A foe standing beside the player is fought, not walked away from:
    // walking away is how a goat nibbles a climber to death.
    const near = world.pass.foes.find(
      (f) => f.alive && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) === 1,
    );
    if (near) {
      step(world, dirTo(p, near));
      continue;
    }
    const path = findPath(world, { x: p.x, y: p.y }, to, hasRope(world));
    if (!path) return 'blocked';
    if (path.length < 2) return 'arrived';
    step(world, dirTo(p, path[1]));
  }
  return 'timeout';
}

/** Walk to the nearest living foe of a kind and bump it, leaving the encounter open. */
function openEncounter(world, kind) {
  const foe = world.pass.foes.find((f) => f.alive && f.kind === kind);
  if (!foe) return false;
  const p = world.player;
  // Step to a tile beside the foe, then into it.
  const neighbours = [
    { x: foe.x + 1, y: foe.y }, { x: foe.x - 1, y: foe.y },
    { x: foe.x, y: foe.y + 1 }, { x: foe.x, y: foe.y - 1 },
  ];
  for (const at of neighbours) {
    const arrived = driveTo(world, at, { stopOnEncounter: true });
    if (arrived === 'encounter') return true;
    if (arrived !== 'arrived') continue;
    const dir = dirTo(world.player, foe);
    step(world, dir);
    if (world.screen === SCREEN_ENCOUNTER) return true;
  }
  return false;
}

function itemAt(world, kind) {
  return world.pass.items.find((i) => i.kind === kind && !i.taken) ?? null;
}

function collect(world, kind) {
  const item = itemAt(world, kind);
  if (!item) return;
  driveTo(world, { x: item.x, y: item.y });
}

/** The full climb: gear up, settle the quest, and (when asked) come home. */
function climb(world, comeHome) {
  collect(world, 'lantern');
  driveTo(world, { x: world.pass.clue.x, y: world.pass.clue.y });
  collect(world, 'rope');
  collect(world, 'charm');
  collect(world, 'cloak');
  collect(world, 'spear');
  driveTo(world, { x: world.pass.target.x, y: world.pass.target.y });
  if (!world.player.questDone) return;
  if (!comeHome) {
    // Stop on the way back, in the Goat Track, where the changed pass shows.
    driveTo(world, { x: 39, y: 15 });
    return;
  }
  driveTo(world, { x: world.pass.shrine.x, y: world.pass.shrine.y });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: clue read, lantern in hand, a goat encounter open.
 * gear: lantern, cloak and charm carried, facing the chasm without the Rope.
 * return: the relic taken, the pass changed, halfway home.
 * end: the whole run, home at the shrine — the run's outcome shown.
 */
export function stageShot(name, world) {
  if (name === 'gear') {
    collect(world, 'lantern');
    collect(world, 'cloak');
    collect(world, 'charm');
    driveTo(world, { x: world.pass.clue.x, y: world.pass.clue.y });
    driveTo(world, { x: 13, y: 18 });
    step(world, 'down');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    climb(world, false);
    return { screen: world.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'end') {
    climb(world, true);
    return { screen: world.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  // cover
  driveTo(world, { x: world.pass.clue.x, y: world.pass.clue.y });
  collect(world, 'lantern');
  openEncounter(world, 'goat');
  return { screen: world.screen === SCREEN_ENCOUNTER ? SCREEN_ENCOUNTER : SCREEN_PLAY };
}
