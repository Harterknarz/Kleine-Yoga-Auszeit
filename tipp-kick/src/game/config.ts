export const CONFIG = {
  // Flight timing (seconds). Scales linearly between min and max power.
  FLIGHT_TIME_AT_MAX_POWER: 0.55,
  FLIGHT_TIME_AT_MIN_POWER: 0.95,
  POWER_MIN: 0.3,

  // Keeper
  DIVE_DURATION: 0.35,       // seconds for keeper to complete a dive
  KEEPER_REACH: 0.35,        // coverage radius when dive completes (goal units)
  KEEPER_STANDING_REACH: 0.15, // coverage radius when standing (no dive)
  KEEPER_START_X: 0,

  // Scatter: higher power = larger random deviation from aim point
  SCATTER_MIN: 0.03,
  SCATTER_MAX: 0.22,

  // Goal bounds (game coordinate space)
  GOAL_X_MIN: -1,
  GOAL_X_MAX: 1,
  GOAL_Y_MIN: 0,
  GOAL_Y_MAX: 1,

  // Bot keeper
  BOT_REACTION_DELAY_MIN: 0.06, // seconds after shot before bot commits to dive
  BOT_REACTION_DELAY_MAX: 0.42,
  BOT_NOISE: 0.35, // how far off from true target the bot can aim

  // Result display before auto-reset
  RESULT_DISPLAY_MS: 1600,
} as const;
