import { useRef, useState } from 'react';
import { CONFIG } from '../game/config';
import { getBallPosition } from '../game/physics';
import type { GameState, Vec2 } from '../game/types';

// SVG viewport
const W = 800;
const H = 500;

// Goal geometry in SVG space
const GOAL_LEFT = 180;
const GOAL_RIGHT = 620;
const GOAL_TOP = 90;
const GOAL_BOTTOM = 360;
const GOAL_W = GOAL_RIGHT - GOAL_LEFT; // 440
const GOAL_H = GOAL_BOTTOM - GOAL_TOP; // 270
const PENALTY_X = W / 2;
const PENALTY_Y = 455;

function goalToSvg(gx: number, gy: number): [number, number] {
  const cx = (GOAL_LEFT + GOAL_RIGHT) / 2;
  const sx = cx + gx * (GOAL_W / 2);
  // gy=0 → GOAL_BOTTOM, gy=1 → GOAL_TOP; below 0 → penalty spot area
  const sy = gy >= 0
    ? GOAL_BOTTOM - gy * GOAL_H
    : GOAL_BOTTOM + (-gy) * (PENALTY_Y - GOAL_BOTTOM) * 2;
  return [sx, sy];
}

function svgToGoal(sx: number, sy: number): Vec2 {
  const cx = (GOAL_LEFT + GOAL_RIGHT) / 2;
  return {
    x: Math.max(-1, Math.min(1, (sx - cx) / (GOAL_W / 2))),
    y: Math.max(0, Math.min(1, (GOAL_BOTTOM - sy) / GOAL_H)),
  };
}

interface Props {
  gameState: GameState;
  flightT: number;
  onShoot: (target: Vec2, power: number) => void;
  onKeeperDiveManual: (target: Vec2) => void;
}

const RESULT_LABELS: Record<string, string> = {
  goal: 'TOR!',
  save: 'PARADE!',
  miss: 'DANEBEN!',
};
const RESULT_COLORS: Record<string, string> = {
  goal: '#22c55e',
  save: '#ef4444',
  miss: '#f59e0b',
};

function NetLines() {
  const lines = [];
  // Vertical lines
  for (let i = 1; i < 6; i++) {
    const x = GOAL_LEFT + (GOAL_W / 6) * i;
    lines.push(<line key={`v${i}`} x1={x} y1={GOAL_TOP} x2={x} y2={GOAL_BOTTOM} stroke="#ffffff18" strokeWidth="1" />);
  }
  // Horizontal lines
  for (let j = 1; j < 4; j++) {
    const y = GOAL_TOP + (GOAL_H / 4) * j;
    lines.push(<line key={`h${j}`} x1={GOAL_LEFT} y1={y} x2={GOAL_RIGHT} y2={y} stroke="#ffffff18" strokeWidth="1" />);
  }
  return <>{lines}</>;
}

export default function Screen({ gameState, flightT, onShoot, onKeeperDiveManual }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragStartRef = useRef<{ svgX: number; svgY: number } | null>(null);
  const [aimPreview, setAimPreview] = useState<{ target: Vec2; power: number } | null>(null);

  function getSvgPoint(clientX: number, clientY: number): { svgX: number; svgY: number } | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const transformed = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { svgX: transformed.x, svgY: transformed.y };
  }

  function isInGoalRect(svgX: number, svgY: number) {
    return svgX >= GOAL_LEFT && svgX <= GOAL_RIGHT && svgY >= GOAL_TOP && svgY <= GOAL_BOTTOM;
  }

  function handlePointerDown(e: React.PointerEvent) {
    if (gameState.phase !== 'aiming') return;
    const pt = getSvgPoint(e.clientX, e.clientY);
    if (!pt || !isInGoalRect(pt.svgX, pt.svgY)) return;
    dragStartRef.current = pt;
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!dragStartRef.current || gameState.phase !== 'aiming') return;
    const pt = getSvgPoint(e.clientX, e.clientY);
    if (!pt) return;
    const dx = pt.svgX - dragStartRef.current.svgX;
    const dy = pt.svgY - dragStartRef.current.svgY;
    const dragDist = Math.sqrt(dx * dx + dy * dy);
    const power = Math.max(CONFIG.POWER_MIN, Math.min(1, dragDist / 160));
    const target = svgToGoal(dragStartRef.current.svgX, dragStartRef.current.svgY);
    setAimPreview({ target, power });
  }

  function handlePointerUp(e: React.PointerEvent) {
    if (!dragStartRef.current || gameState.phase !== 'aiming') {
      dragStartRef.current = null;
      setAimPreview(null);
      return;
    }
    const pt = getSvgPoint(e.clientX, e.clientY);
    if (!pt) { dragStartRef.current = null; setAimPreview(null); return; }

    const dx = pt.svgX - dragStartRef.current.svgX;
    const dy = pt.svgY - dragStartRef.current.svgY;
    const dragDist = Math.sqrt(dx * dx + dy * dy);
    const power = Math.max(CONFIG.POWER_MIN, Math.min(1, dragDist / 160));
    const target = svgToGoal(dragStartRef.current.svgX, dragStartRef.current.svgY);

    dragStartRef.current = null;
    setAimPreview(null);
    onShoot(target, power);
  }

  // Click in goal area during flight: manual keeper dive
  function handleGoalClick(e: React.MouseEvent) {
    if (gameState.phase !== 'flying') return;
    const pt = getSvgPoint(e.clientX, e.clientY);
    if (!pt || !isInGoalRect(pt.svgX, pt.svgY)) return;
    onKeeperDiveManual(svgToGoal(pt.svgX, pt.svgY));
  }

  // Current ball SVG position
  let ballSvgX = PENALTY_X;
  let ballSvgY = PENALTY_Y;
  let ballRadius = 6;

  if (gameState.phase === 'flying' && gameState.actualLanding) {
    const pos = getBallPosition(gameState.actualLanding, flightT);
    const [bx, by] = goalToSvg(pos.x, pos.y);
    ballSvgX = bx;
    ballSvgY = by;
    // Ball grows as it approaches the goal
    const progress = Math.max(0, Math.min(1, (pos.y + 0.5) / 1.5));
    ballRadius = 6 + progress * 8;
  } else if (gameState.phase === 'result' && gameState.actualLanding) {
    const [bx, by] = goalToSvg(gameState.actualLanding.x, gameState.actualLanding.y);
    ballSvgX = bx;
    ballSvgY = by;
    ballRadius = 14;
  }

  // Keeper SVG position
  const keeperCenterX = ((GOAL_LEFT + GOAL_RIGHT) / 2) + gameState.keeperX * (GOAL_W / 2);
  const keeperW = 28;
  const keeperH = 64;

  // Keeper dive animation
  let keeperSvgX = keeperCenterX;
  let keeperSvgY = GOAL_BOTTOM;
  let reachRadius = 0;

  if (gameState.keeperDive && gameState.phase !== 'aiming') {
    const { target, initiatedAtMs } = gameState.keeperDive;
    const flightMs = (gameState.flightDuration ?? 0.8) * 1000;
    const diveMs = CONFIG.DIVE_DURATION * 1000;

    // How far through the dive animation?
    let diveTStart: number;
    if (gameState.phase === 'flying') {
      diveTStart = initiatedAtMs;
    } else {
      // result phase: dive is complete
      diveTStart = 0;
    }

    const elapsedInFlight = gameState.phase === 'flying'
      ? flightT * flightMs
      : flightMs;

    const diveProgress = Math.min(1, (elapsedInFlight - diveTStart) / diveMs);
    const easedDive = diveProgress < 0 ? 0 : Math.pow(Math.max(0, diveProgress), 0.7);

    const [tx, ty] = goalToSvg(target.x, target.y);
    keeperSvgX = keeperCenterX + (tx - keeperCenterX) * easedDive;
    keeperSvgY = GOAL_BOTTOM + (ty - GOAL_BOTTOM) * easedDive;

    if (gameState.phase === 'result') {
      const diveCompletedBeforeBall = initiatedAtMs + diveMs <= flightMs;
      reachRadius = diveCompletedBeforeBall
        ? (GOAL_W / 2) * CONFIG.KEEPER_REACH
        : 0;
    }
  }

  const result = gameState.result;

  return (
    <div style={{ background: '#1a1a2e', display: 'flex', justifyContent: 'center', padding: '8px 0' }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', maxWidth: 900, cursor: gameState.phase === 'aiming' ? 'crosshair' : 'default', userSelect: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onClick={handleGoalClick}
      >
        {/* Field background */}
        <rect x={0} y={0} width={W} height={H} fill="#2d5a27" />
        {/* Penalty area markings */}
        <rect x={120} y={280} width={560} height={200} fill="none" stroke="#ffffff30" strokeWidth="2" />
        <rect x={260} y={330} width={280} height={150} fill="none" stroke="#ffffff30" strokeWidth="2" />
        <circle cx={PENALTY_X} cy={PENALTY_Y - 10} r={4} fill="#ffffff50" />

        {/* Goal box shadow / depth */}
        <rect x={GOAL_LEFT + 4} y={GOAL_TOP + 8} width={GOAL_W} height={GOAL_H} fill="#00000040" rx={2} />

        {/* Goal net */}
        <rect x={GOAL_LEFT} y={GOAL_TOP} width={GOAL_W} height={GOAL_H} fill="#1a1a3e" stroke="none" />
        <NetLines />

        {/* Goal frame */}
        <rect x={GOAL_LEFT - 6} y={GOAL_TOP - 6} width={GOAL_W + 12} height={GOAL_H + 6}
          fill="none" stroke="#e8e8e8" strokeWidth="8" strokeLinejoin="round" />

        {/* Aim preview during drag */}
        {aimPreview && (() => {
          const [ax, ay] = goalToSvg(aimPreview.target.x, aimPreview.target.y);
          const powerPct = Math.round(aimPreview.power * 100);
          const powerColor = aimPreview.power < 0.5 ? '#60a5fa' : aimPreview.power < 0.8 ? '#f59e0b' : '#ef4444';
          return (
            <>
              <circle cx={ax} cy={ay} r={14} fill={`${powerColor}30`} stroke={powerColor} strokeWidth="2" strokeDasharray="4 2" />
              <circle cx={ax} cy={ay} r={4} fill={powerColor} />
              <text x={ax} y={ay - 20} textAnchor="middle" fill={powerColor} fontSize="13" fontWeight="bold">
                {powerPct}%
              </text>
            </>
          );
        })()}

        {/* Keeper dive click hint during flight */}
        {gameState.phase === 'flying' && !gameState.keeperDive && (
          <text x={W / 2} y={GOAL_TOP - 14} textAnchor="middle" fill="#fbbf24cc"
            fontSize="12" fontFamily="monospace">
            Klick ins Tor zum Hechten (oder Pfeiltasten)
          </text>
        )}

        {/* Keeper reach indicator (result phase) */}
        {reachRadius > 0 && (
          <circle cx={keeperSvgX} cy={keeperSvgY} r={reachRadius}
            fill={result === 'save' ? '#22c55e40' : '#ef444420'}
            stroke={result === 'save' ? '#22c55e' : '#ef4444'}
            strokeWidth="2" strokeDasharray="6 3" />
        )}

        {/* Standing reach indicator (aiming phase) */}
        {gameState.phase === 'aiming' && (
          <circle cx={keeperCenterX} cy={GOAL_BOTTOM - 20}
            r={(GOAL_W / 2) * CONFIG.KEEPER_STANDING_REACH}
            fill="#60a5fa15" stroke="#60a5fa40" strokeWidth="1.5" />
        )}

        {/* Keeper body */}
        <g style={{ transition: gameState.phase === 'flying' ? 'none' : undefined }}>
          {/* Shadow */}
          <ellipse cx={keeperSvgX} cy={GOAL_BOTTOM - 2} rx={16} ry={5} fill="#00000050" />
          {/* Body */}
          <rect
            x={keeperSvgX - keeperW / 2}
            y={keeperSvgY - keeperH}
            width={keeperW}
            height={keeperH}
            rx={6}
            fill={gameState.keeperDive ? '#f97316' : '#3b82f6'}
            stroke="#fff"
            strokeWidth="2"
          />
          {/* Head */}
          <circle cx={keeperSvgX} cy={keeperSvgY - keeperH - 12} r={12} fill="#fde68a" stroke="#fff" strokeWidth="2" />
          {/* Gloves (hands) */}
          {gameState.keeperDive && (
            <>
              <circle cx={keeperSvgX - keeperW / 2 - 6} cy={keeperSvgY - keeperH * 0.6} r={8}
                fill="#f97316" stroke="#fff" strokeWidth="1.5" />
              <circle cx={keeperSvgX + keeperW / 2 + 6} cy={keeperSvgY - keeperH * 0.6} r={8}
                fill="#f97316" stroke="#fff" strokeWidth="1.5" />
            </>
          )}
        </g>

        {/* Ball */}
        <g>
          {/* Shadow: projected on goal line */}
          {(gameState.phase === 'flying' || gameState.phase === 'result') && (
            <ellipse
              cx={ballSvgX}
              cy={GOAL_BOTTOM - 2}
              rx={ballRadius * 0.6}
              ry={3}
              fill="#00000050"
            />
          )}
          <circle cx={ballSvgX} cy={ballSvgY} r={ballRadius} fill="#f8f8f8" stroke="#333" strokeWidth="1.5" />
          {/* Ball seam */}
          <path
            d={`M ${ballSvgX - ballRadius * 0.5} ${ballSvgY - ballRadius * 0.2} Q ${ballSvgX} ${ballSvgY - ballRadius * 0.8} ${ballSvgX + ballRadius * 0.5} ${ballSvgY - ballRadius * 0.2}`}
            fill="none" stroke="#33333380" strokeWidth="1.2"
          />
        </g>

        {/* Score bar */}
        <rect x={0} y={0} width={W} height={40} fill="#00000060" />
        <text x={20} y={26} fill="#fff" fontSize="15" fontFamily="monospace">
          Schüsse: {gameState.score.shots}
        </text>
        <text x={W / 2} y={26} textAnchor="middle" fill="#22c55e" fontSize="18" fontWeight="bold" fontFamily="monospace">
          TORE: {gameState.score.goals}
        </text>
        <text x={W - 20} y={26} textAnchor="end" fill="#f87171" fontSize="15" fontFamily="monospace">
          Paraden: {gameState.score.saves}
        </text>

        {/* Phase hint */}
        {gameState.phase === 'aiming' && (
          <text x={W / 2} y={H - 12} textAnchor="middle" fill="#ffffff80" fontSize="13" fontFamily="monospace">
            Klicken + Ziehen auf das Tor zum Schießen
          </text>
        )}

        {/* Result overlay */}
        {gameState.phase === 'result' && result && (
          <>
            <rect x={0} y={0} width={W} height={H} fill="#00000070" />
            <text
              x={W / 2} y={H / 2 - 10}
              textAnchor="middle"
              fill={RESULT_COLORS[result]}
              fontSize="72"
              fontWeight="900"
              fontFamily="monospace"
              style={{ textShadow: '0 0 30px currentColor', filter: 'drop-shadow(0 0 20px currentColor)' }}
            >
              {RESULT_LABELS[result]}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
