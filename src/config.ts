// Gameplay tuning in one place. Distances are meters, times are seconds.
import type { SpeciesId } from './creatures';

// ---- boat
export const MAX_SPEED = 28; // m/s -> one lap of the 1000m torus in ~36s
export const TURN = 2.3; // rad/s
export const BOAT_R = 3.2; // collision radius

// ---- items
export const ITEM_CD = 2.5; // bait / sonar cooldown
export const MAX_EFFECTS = 5; // bait clouds / sonar rings alive at once
export const LIGHT_RANGE = 64; // searchlight reach
export const LIGHT_HALF = 0.42; // searchlight half angle (rad)
export const LIGHT_HOLD = 1.6; // how long the light must stay on a spot to call something

// ---- encounters
export const TRIGGER_DELAY = 2.6; // omen -> creature rises
export const RECALL_COOLDOWN = 30; // a called species can't be called again for this long
export const RARE_P = 0.1; // chance of a rare appearance pattern
export const RARE_GUARANTEE = 3; // the Nth encounter is rare if none has been yet
export const SHALLOW_DEPTH = 70; // whales called in water shallower than this are small
export const LANDMARK_CLEAR = 120; // sonar calls a whale only this far from landmarks
export const WRECK_COMBO = 25; // octopus: sound and bait within this window
/** how close to each landmark the boat must be for its creature */
export const NEAR = { pillars: 55, wreck: 95, buoy: 75, vent: 85, ventClose: 26 };
/** size ranges (m) of the colossal rare individuals */
export const GIANT_SIZE: Partial<Record<SpeciesId, [number, number]>> = { whale: [450, 750], serpent: [400, 750] };

/** creatures that roam their home areas without any item (keeps early play busy) */
export const WANDER: { id: SpeciesId; areas: string[]; every: [number, number]; max: number }[] = [
  { id: 'ray', areas: ['A1', 'B1', 'A2', 'B2'], every: [3, 6], max: 2 },
  { id: 'school', areas: ['A2', 'B2', 'A3', 'B3'], every: [6, 12], max: 1 },
  { id: 'shark', areas: ['A3', 'B3'], every: [18, 30], max: 1 },
  { id: 'hammer', areas: ['C1', 'D1'], every: [7, 13], max: 1 },
  { id: 'whaleshark', areas: ['C4', 'D2', 'D3'], every: [7, 13], max: 1 },
];

// ---- sea events
export const FIRST_STORM: [number, number] = [120, 240];
export const STORM_LENGTH: [number, number] = [40, 60];
export const STORM_GAP: [number, number] = [150, 300];
export const WHIRL_R = 55;
export const WHIRL_CYCLE = 110; // seconds per on/off cycle
export const WHIRL_ON = 60; // seconds active within a cycle
export const WHIRL_SPOTS = [
  { x: 660, y: 130, off: 0 },
  { x: 140, y: 590, off: 55 },
];

// ---- effects
export const MAX_PARTS = 900; // particle cap
