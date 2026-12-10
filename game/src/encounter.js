// Ordinary encounters: when the adventurer bumps a foe, the game stops and
// offers a real choice. Every option changes how it ends, and each one costs
// something different: health, a turn, ground, or an item.
import { FOES } from './config.js';

/** The four choices, in menu order. */
export const CHOICES = [
  { key: '1', id: 'fight', label: 'FIGHT', hint: 'trade blows; the Spear bites hardest' },
  { key: '2', id: 'sneak', label: 'SNEAK PAST', hint: 'slip by unseen — or be caught' },
  { key: '3', id: 'flee', label: 'FLEE', hint: 'give ground, lose time' },
  { key: '4', id: 'use', label: 'USE AN ITEM', hint: 'Torch, Ration or Spear, as the foe allows' },
];

/**
 * What USE AN ITEM does against this foe with this gear, or null when no item
 * carried helps here. The menu shows this before the player commits.
 */
export function useItemOption(foe, gear) {
  if ((foe.kind === 'bat' || foe.kind === 'goat') && gear.has('torch')) {
    return { item: 'torch', text: 'Raise the Torch — the light drives it off.' };
  }
  if (foe.kind === 'wolf' && gear.has('ration')) {
    return { item: 'ration', text: 'Toss a Ration — the wolf eats, you walk on.' };
  }
  if (foe.kind === 'beast' && gear.has('ration')) {
    return { item: 'ration', text: 'Leave a Ration — the Beast eats and wanders off.' };
  }
  if (foe.kind === 'beast' && gear.has('spear')) {
    return { item: 'spear', text: 'Set the Spear — one hard thrust.' };
  }
  return null;
}

/** The player's fighting strength against this foe with this gear. */
export function playerPower(foe, gear) {
  let power = 2;
  if (gear.has('spear')) power += 2;
  if (foe.kind === 'bat' && gear.has('torch')) power += 2;
  if (foe.kind === 'beast' && !gear.has('spear')) power = 0;
  return power;
}

/**
 * Resolve one choice. `roll` is the seeded 0..1 draw for the sneak.
 * Returns { lines, foeGone, moved, damage, itemUsed, questDone }.
 */
export function resolveChoice(choice, foe, gear, roll) {
  const def = FOES[foe.kind];
  const power = playerPower(foe, gear);
  if (choice === 'fight') {
    if (power === 0) {
      return {
        lines: [`Your bare hands cannot wound ${def.name}. It mauls you for ${def.power}.`],
        foeGone: false, moved: false, damage: def.power, itemUsed: null, questDone: false,
      };
    }
    foe.hp -= power;
    if (foe.hp <= 0) {
      const extra = foe.kind === 'beast' ? ' The pass is free of it.' : '';
      return {
        lines: [`You strike ${def.name} for ${power}. It falls.${extra}`],
        foeGone: true, moved: false, damage: 0, itemUsed: null, questDone: foe.kind === 'beast',
      };
    }
    return {
      lines: [
        `You strike ${def.name} for ${power} — it reels, still standing.`,
        `It answers for ${def.power}.`,
      ],
      foeGone: false, moved: false, damage: def.power, itemUsed: null, questDone: false,
    };
  }
  if (choice === 'sneak') {
    const chance = gear.has('lantern') ? 0.45 : 0.65;
    if (roll < chance) {
      return {
        lines: [`You slip past ${def.name} in the dark. It never knew.`],
        foeGone: false, moved: false, damage: 0, itemUsed: null, questDone: false, slipped: true,
      };
    }
    return {
      lines: [`${def.name} hears you. It strikes for ${def.power}.`],
      foeGone: false, moved: false, damage: def.power, itemUsed: null, questDone: false,
    };
  }
  if (choice === 'flee') {
    return {
      lines: [`You give ground before ${def.name}, losing the trail for a turn.`],
      foeGone: false, moved: true, damage: 0, itemUsed: null, questDone: false,
    };
  }
  if (choice === 'use') {
    const option = useItemOption(foe, gear);
    if (!option) {
      return {
        lines: ['Nothing you carry helps against it here.'],
        foeGone: false, moved: false, damage: 0, itemUsed: null, questDone: false,
      };
    }
    if (option.item === 'torch') {
      return {
        lines: [`The Torch flares. ${def.name} shrieks and flees into the dark.`],
        foeGone: true, moved: false, damage: 0, itemUsed: 'torch', questDone: false,
      };
    }
    if (option.item === 'ration') {
      return {
        lines: [
          `You leave a Ration. ${def.name} eats, and forgets you.`,
          ...(foe.kind === 'beast' ? ['The Beast wanders off, belly full. The pass is free of it.'] : []),
        ],
        foeGone: true, moved: false, damage: 0, itemUsed: 'ration', questDone: foe.kind === 'beast',
      };
    }
    // Spear thrust: heavy damage, and the Beast goes down.
    foe.hp -= 6;
    if (foe.hp <= 0) {
      return {
        lines: ['You set the Spear. One hard thrust — the Beast falls. The pass is free of it.'],
        foeGone: true, moved: false, damage: 0, itemUsed: null, questDone: true,
      };
    }
    return {
      lines: ['You set the Spear and thrust — the Beast reels, still standing.'],
      foeGone: false, moved: false, damage: 0, itemUsed: null, questDone: false,
    };
  }
  return { lines: [], foeGone: false, moved: false, damage: 0, itemUsed: null, questDone: false };
}
