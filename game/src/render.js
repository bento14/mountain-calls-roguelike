// Drawing only: the world's state and the current screen in, pixels out. A
// fixed 1280x720 logical area scales to fit the window, centred, the margin
// filled with the backdrop colour. The map is one ASCII grid; the right-hand
// panel names the seed, the region, the quest, the clue and the gear, so the
// whole game reads at a glance even when the screenshot is shrunk.
import { CHOICES, useItemOption } from './encounter.js';
import { BEST_KEY, FONT, GRID, PALETTE, REGIONS } from './config.js';
import { regionAt } from './pass.js';
import { SCREEN_ENCOUNTER, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, encounterMenu, regionName } from './world.js';

const VIEW = { width: 1280, height: 720 };
const MAP = { x: 10, y: 46, cellW: 12, cellH: 21 };
const HUD = { x: 956, y: 46, w: 314, h: 630 };

const TILE_COLORS = {
  '#': PALETTE.wall,
  '.': PALETTE.floor,
  ',': PALETTE.trail,
  '*': PALETTE.snow,
  '~': PALETTE.chasm,
  '\u2020': PALETTE.cursed,
  '\u2248': PALETTE.mist,
};

function wrap(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function text(value, x, y, size, color, align = 'left', bold = false) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'top';
    context.fillText(value, x, y);
  }

  function drawMap(world) {
    const pass = world.pass;
    const tiles = pass.tiles;
    context.font = `16px ${FONT}`;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    for (let y = 0; y < GRID.rows; y += 1) {
      for (let x = 0; x < GRID.cols; x += 1) {
        const ch = tiles[y][x];
        context.fillStyle = TILE_COLORS[ch] ?? PALETTE.floor;
        context.fillText(ch, MAP.x + x * MAP.cellW, MAP.y + y * MAP.cellH);
      }
    }
    // Region names, dim, along each region's top edge.
    for (const region of REGIONS) {
      text(`${region.id} ${region.name.toUpperCase()}`, MAP.x + region.x * MAP.cellW, MAP.y + region.y * MAP.cellH - 2, 11, PALETTE.dim);
    }
    // The shrine where the run starts and must end.
    context.fillStyle = PALETTE.quest;
    context.fillText('^', MAP.x + pass.shrine.x * MAP.cellW, MAP.y + pass.shrine.y * MAP.cellH);
    // The clue stone, until it is read.
    if (!pass.clue.found) {
      context.fillStyle = PALETTE.accent;
      context.fillText('?', MAP.x + pass.clue.x * MAP.cellW, MAP.y + pass.clue.y * MAP.cellH);
    }
    // Gear and rations lying in the pass.
    for (const item of pass.items) {
      if (item.taken) continue;
      context.fillStyle = item.kind === 'ration' ? PALETTE.good : PALETTE.quest;
      context.fillText(item.glyph, MAP.x + item.x * MAP.cellW, MAP.y + item.y * MAP.cellH);
    }
    // The quest's target, until it is settled.
    if (!world.player.questDone && pass.quest.key !== 'beast') {
      context.fillStyle = PALETTE.quest;
      context.fillText(pass.target.glyph, MAP.x + pass.target.x * MAP.cellW, MAP.y + pass.target.y * MAP.cellH);
    }
    // Foes.
    for (const foe of pass.foes) {
      if (!foe.alive) continue;
      const color = { goat: '#d8c9a3', bat: '#b39ddb', wolf: '#9fb3c8', beast: '#e5534b' }[foe.kind];
      context.fillStyle = color;
      context.fillText(foe.kind === 'beast' ? 'B' : foe.kind === 'goat' ? 'g' : foe.kind === 'bat' ? 'b' : 'w',
        MAP.x + foe.x * MAP.cellW, MAP.y + foe.y * MAP.cellH);
    }
    // The adventurer.
    context.fillStyle = PALETTE.player;
    context.font = `bold 16px ${FONT}`;
    context.fillText('@', MAP.x + world.player.x * MAP.cellW, MAP.y + world.player.y * MAP.cellH);
  }

  function drawHud(world) {
    const p = world.player;
    const pass = world.pass;
    const x = HUD.x;
    let y = HUD.y;
    context.strokeStyle = PALETTE.border;
    context.strokeRect(x, y, HUD.w, HUD.h);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x + 1, y + 1, HUD.w - 2, HUD.h - 2);
    const ix = x + 14;
    text('WHEN THE MOUNTAIN CALLS', ix, y + 12, 15, PALETTE.text, 'left', true);
    y += 44;
    text(`SEED ${world.seed}`, ix, y, 15, PALETTE.muted);
    y += 26;
    const region = regionAt(p.x, p.y);
    text(`REGION ${region}/9 — ${regionName(world, p.x, p.y).split(' — ')[1] ?? ''}`, ix, y, 15, PALETTE.accent, 'left', true);
    y += 30;
    text('QUEST', ix, y, 13, PALETTE.muted);
    y += 18;
    for (const line of wrap(pass.quest.title, 30)) {
      text(line, ix, y, 15, PALETTE.text, 'left', true);
      y += 20;
    }
    y += 8;
    text('CLUE', ix, y, 13, PALETTE.muted);
    y += 18;
    const clueText = pass.clue.found ? `"${pass.clue.text}"` : 'Not found yet — seek the carved stone in the Pinewood (region 2).';
    for (const line of wrap(clueText, 30)) {
      text(line, ix, y, 14, pass.clue.found ? PALETTE.good : PALETTE.muted);
      y += 19;
    }
    y += 10;
    text('GEAR', ix, y, 13, PALETTE.muted);
    y += 18;
    if (p.gear.size === 0) {
      text('none yet — the pass provides', ix, y, 14, PALETTE.muted);
      y += 20;
    } else {
      const names = { rope: 'Rope', lantern: 'Lantern', cloak: 'Warm Cloak', charm: 'Iron Charm', spear: 'Beast-bane Spear', torch: 'Torch', ration: 'Ration' };
      for (const kind of ['rope', 'lantern', 'cloak', 'charm', 'spear', 'torch', 'ration']) {
        if (p.gear.has(kind)) {
          text(`· ${names[kind]}`, ix, y, 14, PALETTE.text);
          y += 19;
        }
      }
    }
    y += 10;
    const hpBar = '\u2588'.repeat(p.hp) + '\u2591'.repeat(Math.max(0, p.maxHp - p.hp));
    text(`HP ${hpBar} ${p.hp}/${p.maxHp}`, ix, y, 14, p.hp <= 3 ? PALETTE.danger : PALETTE.text, 'left', true);
    y += 26;
    text(`TURNS ${p.turns}`, ix, y, 14, PALETTE.muted);
    y += 24;
    if (p.questDone) {
      text('QUEST DONE — return to the shrine ^', ix, y, 13, PALETTE.good, 'left', true);
      y += 22;
    }
    if (world.changed) {
      text('THE PASS HAS CHANGED', ix, y, 13, PALETTE.danger, 'left', true);
      y += 20;
      for (const line of wrap('The old road is rubble. A goat track opens.', 30)) {
        text(line, ix, y, 13, PALETTE.danger);
        y += 18;
      }
    }
    // Controls, pinned to the panel's foot.
    const foot = HUD.y + HUD.h - 66;
    text('Move: arrows / WASD / HJKL', ix, foot, 13, PALETTE.muted);
    text('Encounter: keys 1–4 · E eat a Ration', ix, foot + 18, 13, PALETTE.muted);
    text('P pause · R restart · Space start', ix, foot + 36, 13, PALETTE.muted);
  }

  function drawMessages(world) {
    let y = 684;
    for (const line of world.messages.slice(-2)) {
      text(line, MAP.x, y, 14, PALETTE.muted);
      y += 18;
    }
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const width = 600;
    const height = 150 + lines.length * 26;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.border;
    context.strokeRect(x, y, width, height);
    text(title, VIEW.width / 2, y + 26, 30, titleColor ?? PALETTE.text, 'center', true);
    lines.forEach((line, i) => {
      text(line, VIEW.width / 2, y + 84 + i * 26, 17, PALETTE.text, 'center');
    });
    text(prompt, VIEW.width / 2, y + height - 40, 16, PALETTE.quest, 'center');
  }

  function drawTitle(world) {
    drawPanel('WHEN THE MOUNTAIN CALLS', [
      'An original ASCII roguelike. One @, nine regions, one quest.',
      `Seed ${world.seed}: ${world.pass.quest.title}.`,
      'Find the clue, gather gear, settle the quest — then come home.',
      'The pass changes behind you. Death ends the run.',
      '',
      'Original ASCII art — no borrowed assets.',
    ], 'Press Space to climb', PALETTE.quest);
  }

  function drawEncounter(world) {
    const menu = encounterMenu(world);
    if (!menu) return;
    const foe = menu.foe;
    const p = world.player;
    const width = 680;
    const lines = [
      `A ${foe.name} bars the way.  (foe ${foe.hp} HP · you ${p.hp} HP)`,
      '',
      ...CHOICES.map((c) => {
        let label = `${c.key}  ${c.label} — ${c.hint}`;
        if (c.id === 'use') label = menu.use ? `${c.key}  USE AN ITEM — ${menu.use.text}` : `${c.key}  USE AN ITEM — nothing you carry helps here`;
        return label;
      }),
      '',
      'Each choice costs something different: health, a turn, ground, or an item.',
    ];
    const height = 130 + lines.length * 24;
    const x = MAP.x + Math.floor((936 - width) / 2);
    const y = 330;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.danger;
    context.strokeRect(x, y, width, height);
    const cx = x + width / 2;
    text('ENCOUNTER', cx, y + 20, 24, PALETTE.danger, 'center', true);
    lines.forEach((line, i) => {
      text(line, cx, y + 62 + i * 24, 15, PALETTE.text, 'center');
    });
  }

  function drawOver(world) {
    const won = world.player.questDone && world.player.x === world.pass.shrine.x && world.player.y === world.pass.shrine.y && world.player.hp > 0;
    const title = won ? 'THE PASS IS CROSSED' : 'THE RUN ENDS';
    const lines = [
      ...wrap(world.outcome, 52),
      '',
      `Seed ${world.seed} · ${world.pass.quest.title} · ${world.player.turns} turns · Region ${regionAt(world.player.x, world.player.y)}/9`,
      '',
      ...wrap('Original ASCII art by bento14 — no borrowed assets, no itch.io art used.', 52),
    ];
    drawPanel(title, lines, 'Press R to climb again', won ? PALETTE.good : PALETTE.danger);
  }

  /** Paint one frame for the world's current screen. */
  function draw(world) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    text('WHEN THE MOUNTAIN CALLS — an ASCII roguelike', 10, 12, 18, PALETTE.text, 'left', true);
    text(`seed ${world.seed}`, 1270, 14, 14, PALETTE.muted, 'right');
    drawMap(world);
    drawHud(world);
    if (world.screen === SCREEN_PLAY || world.screen === SCREEN_ENCOUNTER) drawMessages(world);
    if (world.screen === SCREEN_TITLE) drawTitle(world);
    else if (world.screen === SCREEN_ENCOUNTER) drawEncounter(world);
    else if (world.screen === SCREEN_OVER) drawOver(world);
    else if (world.screen === 'paused') {
      drawPanel('Paused', ['The mountain waits.'], 'Press P to resume');
    }
  }

  return { draw, resize };
}
