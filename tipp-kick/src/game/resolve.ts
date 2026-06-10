import { CONFIG } from './config';
import type { KeeperDive, ShotResult, Vec2 } from './types';

function dist(a: Vec2, b: Vec2): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function isInGoal(p: Vec2): boolean {
  return (
    p.x >= CONFIG.GOAL_X_MIN &&
    p.x <= CONFIG.GOAL_X_MAX &&
    p.y >= CONFIG.GOAL_Y_MIN &&
    p.y <= CONFIG.GOAL_Y_MAX
  );
}

/**
 * Determines the outcome of a shot.
 *
 * Timing rule: a dive completes (DIVE_DURATION seconds after initiation) and
 * only covers the dive target if that completion time <= ball arrival time.
 * A dive started too late contributes no coverage — keeper is mid-air.
 *
 * Standing rule: keeper always covers a small radius around their standing
 * position (center of body ≈ y=0.2) even without diving.
 */
export function resolveShot(
  actualLanding: Vec2,
  keeperX: number,
  keeperDive: KeeperDive | undefined,
  flightDuration: number,
): ShotResult {
  if (!isInGoal(actualLanding)) return 'miss';

  const flightMs = flightDuration * 1000;

  if (keeperDive) {
    const diveCompleteMs = keeperDive.initiatedAtMs + CONFIG.DIVE_DURATION * 1000;
    if (diveCompleteMs <= flightMs) {
      // Dive finished before ball arrived: check dive coverage
      if (dist(actualLanding, keeperDive.target) <= CONFIG.KEEPER_REACH) return 'save';
      // Dive finished but aimed wrong; standing coverage no longer applies
      // (keeper is fully committed / on the ground in wrong spot)
      return 'goal';
    }
    // Dive in progress but not complete: keeper is mid-air, no useful coverage
    return 'goal';
  }

  // No dive: standing save
  const standingCenter: Vec2 = { x: keeperX, y: 0.2 };
  if (dist(actualLanding, standingCenter) <= CONFIG.KEEPER_STANDING_REACH) return 'save';

  return 'goal';
}
