// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, encounter and over. This is a turn-based game, so a held direction
// takes one step per frame tick, not one per frame — the loop throttles moves
// to six a second so a held key walks instead of teleporting.
//
// ?seed=N fixes the mountain. ?shot=cover|gear|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, step, chooseEncounter, eatRation, SCREEN_ENCOUNTER, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_EAT, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const MOVE_EVERY = 1 / 6;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
// A handle for live playtests: the driver's assertions read the world here.
window.__world = world;

function runShot(name) {
  // Stage from the play screen: the rules only move on it.
  world.screen = SCREEN_PLAY;
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  // The shot scenes leave the world on the screen they staged.
  world.screen = scene.screen;
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let moveAccumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createWorld(seed);
    world.pass = fresh.pass;
    world.player = fresh.player;
    world.messages = fresh.messages;
    world.screen = SCREEN_PLAY;
    world.encounterFoe = null;
    world.changed = false;
    world.outcome = '';
    screen = SCREEN_PLAY;
    announce(`Playing. ${world.pass.quest.title}.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.player.questDone && world.player.hp > 0 && world.player.turns > best) {
      best = world.player.turns;
      saveBest(best);
    }
    announce(world.outcome);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_EAT && screen === SCREEN_PLAY) eatRation(world);
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = 'paused';
      world.screen = 'paused';
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === 'paused') {
      screen = SCREEN_PLAY;
      world.screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_ENCOUNTER) {
      const choice = input.takeChoice();
      if (choice) {
        chooseEncounter(world, choice);
        if (world.screen === SCREEN_OVER) endGame();
        else screen = SCREEN_PLAY;
      }
    }
  }

  function stepGame() {
    if (screen !== SCREEN_PLAY) return;
    const direction = input.takeDirection();
    if (!direction) return;
    step(world, direction);
    if (world.screen === SCREEN_ENCOUNTER) screen = SCREEN_ENCOUNTER;
    else if (world.screen === SCREEN_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_ENCOUNTER) {
      while (accumulator >= STEP) {
        accumulator -= STEP;
        moveAccumulator += STEP;
        if (screen === SCREEN_PLAY && moveAccumulator >= MOVE_EVERY) {
          moveAccumulator = 0;
          stepGame();
        }
      }
    } else {
      accumulator = 0;
      moveAccumulator = 0;
    }
    renderer.draw(world);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = 'paused';
      world.screen = 'paused';
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Space to climb.');
  requestAnimationFrame(frame);
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

if (shot) runShot(shot);
else runGame();
