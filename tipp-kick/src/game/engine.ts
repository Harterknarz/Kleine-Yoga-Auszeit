import { CONFIG } from './config';
import { applyScatter, getFlightDuration } from './physics';
import { resolveShot } from './resolve';
import type { GameState, Shot, Vec2 } from './types';

export function createInitialState(): GameState {
  return {
    phase: 'aiming',
    score: { shots: 0, goals: 0, saves: 0 },
    keeperX: CONFIG.KEEPER_START_X,
  };
}

export function shoot(state: GameState, shot: Shot): GameState {
  if (state.phase !== 'aiming') return state;
  return {
    ...state,
    phase: 'flying',
    shot,
    actualLanding: applyScatter(shot),
    flightDuration: getFlightDuration(shot.power),
    keeperDive: undefined,
    result: undefined,
  };
}

export function keeperMove(state: GameState, x: number): GameState {
  if (state.phase !== 'aiming') return state;
  return { ...state, keeperX: Math.max(-1, Math.min(1, x)) };
}

export function keeperDive(state: GameState, target: Vec2, elapsedMs: number): GameState {
  if (state.phase !== 'flying' || state.keeperDive) return state;
  const clamped: Vec2 = {
    x: Math.max(CONFIG.GOAL_X_MIN, Math.min(CONFIG.GOAL_X_MAX, target.x)),
    y: Math.max(CONFIG.GOAL_Y_MIN, Math.min(CONFIG.GOAL_Y_MAX, target.y)),
  };
  return { ...state, keeperDive: { target: clamped, initiatedAtMs: elapsedMs } };
}

export function completeFlight(state: GameState): GameState {
  if (state.phase !== 'flying' || !state.actualLanding || !state.flightDuration) return state;

  const result = resolveShot(
    state.actualLanding,
    state.keeperX,
    state.keeperDive,
    state.flightDuration,
  );

  const s = state.score;
  const score = {
    shots: s.shots + 1,
    goals: result === 'goal' ? s.goals + 1 : s.goals,
    saves: result === 'save' ? s.saves + 1 : s.saves,
  };

  return { ...state, phase: 'result', result, score };
}

export function resetRound(state: GameState): GameState {
  return {
    ...state,
    phase: 'aiming',
    shot: undefined,
    actualLanding: undefined,
    flightDuration: undefined,
    keeperDive: undefined,
    result: undefined,
    keeperX: CONFIG.KEEPER_START_X,
  };
}
