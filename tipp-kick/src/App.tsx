import { useCallback, useEffect, useRef, useState } from 'react';
import { CONFIG } from './game/config';
import {
  completeFlight,
  createInitialState,
  keeperDive as engineKeeperDive,
  keeperMove,
  resetRound,
  shoot,
} from './game/engine';
import type { GameState, Vec2 } from './game/types';
import { makeBotDecision } from './dev/keeperBot';
import DevControls from './dev/DevControls';
import Screen from './screen/Screen';

export default function App() {
  const [gameState, setGameState] = useState<GameState>(createInitialState);
  const [keeperMode, setKeeperMode] = useState<'bot' | 'manual'>('bot');
  const [flightT, setFlightT] = useState(0);

  const flightStartRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const botTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Stable ref so keyboard callbacks read current state without stale closures
  const gameStateRef = useRef(gameState);
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);

  const cancelTimers = useCallback(() => {
    if (animFrameRef.current) { cancelAnimationFrame(animFrameRef.current); animFrameRef.current = null; }
    if (botTimeoutRef.current) { clearTimeout(botTimeoutRef.current); botTimeoutRef.current = null; }
    if (resetTimeoutRef.current) { clearTimeout(resetTimeoutRef.current); resetTimeoutRef.current = null; }
  }, []);

  // Start animation loop when phase becomes 'flying'
  useEffect(() => {
    if (gameState.phase !== 'flying') return;

    flightStartRef.current = performance.now();
    const flightMs = (gameState.flightDuration ?? 0.8) * 1000;

    // Schedule bot dive
    if (keeperMode === 'bot' && gameState.shot) {
      const decision = makeBotDecision(gameState.shot, gameState.flightDuration ?? 0.8);
      botTimeoutRef.current = setTimeout(() => {
        setGameState(prev => engineKeeperDive(prev, decision.diveTarget, decision.diveDelayMs));
      }, decision.diveDelayMs);
    }

    const animate = (now: number) => {
      const elapsed = now - (flightStartRef.current ?? now);
      const t = Math.min(1, elapsed / flightMs);
      setFlightT(t);

      if (t >= 1) {
        setGameState(prev => completeFlight(prev));
        resetTimeoutRef.current = setTimeout(() => {
          setGameState(prev => resetRound(prev));
        }, CONFIG.RESULT_DISPLAY_MS);
      } else {
        animFrameRef.current = requestAnimationFrame(animate);
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);

    return () => { cancelTimers(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.phase]);

  // Keyboard controls for manual keeper
  useEffect(() => {
    if (keeperMode !== 'manual') return;

    const MOVE_STEP = 0.1;
    const DIVE_MAP: Record<string, Vec2> = {
      q: { x: -0.72, y: 0.72 },
      e: { x:  0.72, y: 0.72 },
      a: { x: -0.72, y: 0.12 },
      d: { x:  0.72, y: 0.12 },
      w: { x:  0,    y: 0.75 },
    };

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      const key = ev.key.toLowerCase();
      const state = gameStateRef.current;

      if (state.phase === 'aiming') {
        if (key === 'a' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          setGameState(prev => keeperMove(prev, prev.keeperX - MOVE_STEP));
        } else if (key === 'd' || ev.key === 'ArrowRight') {
          ev.preventDefault();
          setGameState(prev => keeperMove(prev, prev.keeperX + MOVE_STEP));
        }
      }

      if (state.phase === 'flying' && !state.keeperDive) {
        const target = DIVE_MAP[key];
        if (target) {
          ev.preventDefault();
          const elapsed = flightStartRef.current ? performance.now() - flightStartRef.current : 0;
          setGameState(prev => engineKeeperDive(prev, target, elapsed));
          return;
        }
        if (ev.key === ' ') {
          ev.preventDefault();
          const elapsed = flightStartRef.current ? performance.now() - flightStartRef.current : 0;
          setGameState(prev => engineKeeperDive(prev, { x: prev.keeperX, y: 0.25 }, elapsed));
          return;
        }
        if (ev.key === 'ArrowLeft') {
          ev.preventDefault();
          const elapsed = flightStartRef.current ? performance.now() - flightStartRef.current : 0;
          setGameState(prev => engineKeeperDive(prev, { x: -0.72, y: 0.2 }, elapsed));
        } else if (ev.key === 'ArrowRight') {
          ev.preventDefault();
          const elapsed = flightStartRef.current ? performance.now() - flightStartRef.current : 0;
          setGameState(prev => engineKeeperDive(prev, { x: 0.72, y: 0.2 }, elapsed));
        } else if (ev.key === 'ArrowUp') {
          ev.preventDefault();
          const elapsed = flightStartRef.current ? performance.now() - flightStartRef.current : 0;
          setGameState(prev => engineKeeperDive(prev, { x: prev.keeperX, y: 0.75 }, elapsed));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keeperMode]);

  const handleShoot = useCallback((target: Vec2, power: number) => {
    setGameState(prev => shoot(prev, { target, power }));
  }, []);

  const handleKeeperDiveManual = useCallback((target: Vec2) => {
    if (keeperMode !== 'manual') return;
    const elapsed = flightStartRef.current ? performance.now() - flightStartRef.current : 0;
    setGameState(prev => engineKeeperDive(prev, target, elapsed));
  }, [keeperMode]);

  const handleDiveFromControls = useCallback((target: Vec2) => {
    const elapsed = flightStartRef.current ? performance.now() - flightStartRef.current : 0;
    setGameState(prev => engineKeeperDive(prev, target, elapsed));
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: '#0f0f1a', display: 'flex', flexDirection: 'column' }}>
      <Screen
        gameState={gameState}
        flightT={flightT}
        onShoot={handleShoot}
        onKeeperDiveManual={handleKeeperDiveManual}
      />
      <DevControls
        gameState={gameState}
        keeperMode={keeperMode}
        onKeeperModeChange={setKeeperMode}
        onKeeperDive={handleDiveFromControls}
      />
    </div>
  );
}
