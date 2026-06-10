import type { GameState, Vec2 } from '../game/types';

interface Props {
  gameState: GameState;
  keeperMode: 'bot' | 'manual';
  onKeeperModeChange: (mode: 'bot' | 'manual') => void;
  onKeeperDive: (target: Vec2) => void;
}

const DIVE_TARGETS: { label: string; key: string; target: Vec2 }[] = [
  { label: '↖ Links oben',  key: 'Q', target: { x: -0.72, y: 0.72 } },
  { label: '↗ Rechts oben', key: 'E', target: { x:  0.72, y: 0.72 } },
  { label: '← Links unten',  key: 'A', target: { x: -0.72, y: 0.12 } },
  { label: '→ Rechts unten', key: 'D', target: { x:  0.72, y: 0.12 } },
  { label: '↑ Mitte oben',   key: 'W', target: { x:  0,    y: 0.75 } },
];

const btnBase: React.CSSProperties = {
  padding: '8px 14px',
  borderRadius: 6,
  border: '1px solid #444',
  cursor: 'pointer',
  fontFamily: 'monospace',
  fontSize: 13,
  fontWeight: 600,
};

export default function DevControls({
  gameState,
  keeperMode,
  onKeeperModeChange,
  onKeeperDive,
}: Props) {
  const isFlying = gameState.phase === 'flying';
  const isAiming = gameState.phase === 'aiming';
  const hasDived = !!gameState.keeperDive;

  return (
    <div style={{
      display: 'flex',
      gap: 24,
      padding: '12px 20px',
      background: '#0f0f1a',
      color: '#e2e8f0',
      fontFamily: 'monospace',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      borderTop: '1px solid #2d2d4e',
    }}>

      {/* ── Shooter panel ── */}
      <div style={{ flex: '1 1 200px', minWidth: 180 }}>
        <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6, letterSpacing: 1 }}>
          SCHÜTZE
        </div>
        <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.6 }}>
          {isAiming ? (
            <>
              <div>• Klick + Ziehen im Tor</div>
              <div style={{ color: '#94a3b8', fontSize: 11 }}>Startpunkt = Ziel</div>
              <div style={{ color: '#94a3b8', fontSize: 11 }}>Zugweite = Kraft</div>
            </>
          ) : isFlying ? (
            <div style={{ color: '#fbbf24' }}>Ball im Flug…</div>
          ) : gameState.phase === 'result' ? (
            <div style={{ color: '#64748b' }}>Warte auf Reset…</div>
          ) : null}
        </div>
        {isFlying && gameState.shot && (
          <div style={{ marginTop: 8, fontSize: 12, color: '#94a3b8' }}>
            Kraft: <span style={{ color: '#f59e0b', fontWeight: 700 }}>
              {Math.round(gameState.shot.power * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* ── Keeper panel ── */}
      <div style={{ flex: '2 1 300px', minWidth: 280 }}>
        <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6, letterSpacing: 1 }}>
          TORWART
        </div>

        {/* Mode toggle */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          {(['bot', 'manual'] as const).map(m => (
            <button
              key={m}
              onClick={() => onKeeperModeChange(m)}
              style={{
                ...btnBase,
                background: keeperMode === m ? '#3b82f6' : '#1e1e3a',
                color: keeperMode === m ? '#fff' : '#94a3b8',
                borderColor: keeperMode === m ? '#3b82f6' : '#444',
              }}
            >
              {m === 'bot' ? 'Bot' : 'Manuell'}
            </button>
          ))}
        </div>

        {keeperMode === 'manual' && (
          <>
            {isAiming && (
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>
                Position: <kbd style={kbdStyle}>A</kbd> / <kbd style={kbdStyle}>D</kbd> oder{' '}
                <kbd style={kbdStyle}>←</kbd> / <kbd style={kbdStyle}>→</kbd>
                <span style={{ marginLeft: 8, color: '#60a5fa' }}>
                  x = {gameState.keeperX.toFixed(2)}
                </span>
              </div>
            )}

            {isFlying && (
              <div>
                <div style={{ fontSize: 12, color: hasDived ? '#94a3b8' : '#fbbf24', marginBottom: 6 }}>
                  {hasDived ? 'Gehechtet! ✓' : 'Hechten wählen:'}
                </div>
                {!hasDived && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {DIVE_TARGETS.map(({ label, key, target }) => (
                      <button
                        key={key}
                        onClick={() => onKeeperDive(target)}
                        style={{
                          ...btnBase,
                          background: '#1e1e3a',
                          color: '#e2e8f0',
                          fontSize: 12,
                          padding: '6px 10px',
                        }}
                      >
                        <kbd style={{ ...kbdStyle, marginRight: 4 }}>{key}</kbd>
                        {label}
                      </button>
                    ))}
                    <button
                      onClick={() => onKeeperDive({ x: gameState.keeperX, y: 0.25 })}
                      style={{ ...btnBase, background: '#1e1e3a', color: '#94a3b8', fontSize: 12, padding: '6px 10px' }}
                    >
                      <kbd style={{ ...kbdStyle, marginRight: 4 }}>Space</kbd>
                      Stellen
                    </button>
                  </div>
                )}
              </div>
            )}

            {!isAiming && !isFlying && (
              <div style={{ fontSize: 12, color: '#475569' }}>Bereit für die nächste Runde.</div>
            )}
          </>
        )}

        {keeperMode === 'bot' && (
          <div style={{ fontSize: 12, color: '#64748b' }}>
            Bot reagiert automatisch mit leichtem Zufall.
          </div>
        )}
      </div>

      {/* ── Timing hint ── */}
      {isFlying && gameState.flightDuration && (
        <div style={{ flex: '1 1 120px', fontSize: 11, color: '#475569', lineHeight: 1.8 }}>
          Flugzeit: {(gameState.flightDuration * 1000).toFixed(0)} ms<br />
          Hecht-Zeit: {Math.round(200)} ms min
        </div>
      )}
    </div>
  );
}

const kbdStyle: React.CSSProperties = {
  background: '#2d2d4e',
  border: '1px solid #444',
  borderRadius: 3,
  padding: '1px 5px',
  fontSize: 11,
  color: '#e2e8f0',
};
