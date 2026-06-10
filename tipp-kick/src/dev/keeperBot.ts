import { CONFIG } from '../game/config';
import type { Shot, Vec2 } from '../game/types';

export interface BotDecision {
  diveTarget: Vec2;
  diveDelayMs: number;
}

/**
 * Simple keeper bot: observes the shot target with noise, then commits to a
 * dive after a random delay within the reaction window.
 * The bot does NOT see actualLanding — only shot.target (plus noise).
 */
export function makeBotDecision(shot: Shot, flightDuration: number): BotDecision {
  const noise = CONFIG.BOT_NOISE;
  const diveTarget: Vec2 = {
    x: Math.max(-1, Math.min(1, shot.target.x + (Math.random() - 0.5) * noise)),
    y: Math.max(0, Math.min(1, shot.target.y + (Math.random() - 0.5) * noise * 0.6)),
  };

  // The bot must initiate its dive early enough to finish before ball arrives.
  // Latest safe initiation: flightDuration - DIVE_DURATION seconds.
  const latestSafe = (flightDuration - CONFIG.DIVE_DURATION) * 1000;
  const delayMin = CONFIG.BOT_REACTION_DELAY_MIN * 1000;
  // Cap random window at 90% of the safe window so bot mostly saves reachable shots
  const delayMax = Math.min(CONFIG.BOT_REACTION_DELAY_MAX * 1000, latestSafe * 0.9);

  const diveDelayMs = delayMin + Math.random() * Math.max(0, delayMax - delayMin);

  return { diveTarget, diveDelayMs };
}
