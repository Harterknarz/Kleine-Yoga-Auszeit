export interface Vec2 {
  x: number;
  y: number;
}

export interface Shot {
  target: Vec2;   // aim point in goal space: x ∈ [-1,1], y ∈ [0,1]
  power: number;  // 0–1
}

export interface KeeperDive {
  target: Vec2;
  initiatedAtMs: number; // ms elapsed since shot was fired
}

export type ShotResult = 'goal' | 'save' | 'miss';

export type GamePhase = 'aiming' | 'flying' | 'result';

export interface Score {
  shots: number;
  goals: number;
  saves: number;
}

export interface GameState {
  phase: GamePhase;
  score: Score;
  keeperX: number;          // keeper x position in [-1,1]
  shot?: Shot;
  actualLanding?: Vec2;     // shot.target + scatter, computed at shot time
  flightDuration?: number;  // seconds
  keeperDive?: KeeperDive;
  result?: ShotResult;
}
