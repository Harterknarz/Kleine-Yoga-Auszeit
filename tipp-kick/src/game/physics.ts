import { CONFIG } from './config';
import type { Shot, Vec2 } from './types';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

/**
 * Flight duration in seconds based on shot power.
 * Higher power = faster ball = less reaction time.
 */
export function getFlightDuration(power: number): number {
  const clamped = Math.max(CONFIG.POWER_MIN, Math.min(1, power));
  const t = (clamped - CONFIG.POWER_MIN) / (1 - CONFIG.POWER_MIN);
  return lerp(CONFIG.FLIGHT_TIME_AT_MIN_POWER, CONFIG.FLIGHT_TIME_AT_MAX_POWER, t);
}

/**
 * Applies random scatter to the shot target.
 * Higher power = larger deviation from aim point.
 * Returns the actual landing position (may be outside goal bounds → 'miss').
 */
export function applyScatter(shot: Shot): Vec2 {
  const radius = lerp(CONFIG.SCATTER_MIN, CONFIG.SCATTER_MAX, shot.power);
  const angle = Math.random() * 2 * Math.PI;
  // Square-root distribution: uniform area within the scatter circle
  const r = Math.sqrt(Math.random()) * radius;
  return {
    x: shot.target.x + Math.cos(angle) * r,
    y: shot.target.y + Math.sin(angle) * r,
  };
}

/**
 * Ball position in game coordinates at normalized flight progress t ∈ [0,1].
 * Ball starts at the penalty spot (0, -0.5) and travels to actualLanding.
 * A slight vertical arc is added to simulate ball lift.
 */
export function getBallPosition(actualLanding: Vec2, t: number): Vec2 {
  const clamped = Math.max(0, Math.min(1, t));
  // Mild ease-in: kicked ball accelerates slightly off the spot
  const eased = Math.pow(clamped, 0.9);
  const start: Vec2 = { x: 0, y: -0.5 };
  const arcLift = Math.sin(clamped * Math.PI) * 0.15;
  return {
    x: lerp(start.x, actualLanding.x, eased),
    y: lerp(start.y, actualLanding.y, eased) + arcLift,
  };
}
