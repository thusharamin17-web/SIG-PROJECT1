import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AuthPage } from './components/AuthPage';
import { GameHub, type GameLaunchMode } from './components/GameHub';
import { GameArena } from './components/GameArena';
import { DialogBox } from './components/DialogBox';

type ThemeMode = 'gba' | 'dmg';
type ActiveView = 'hub' | 'game';

function AppContent() {
  const { user, loading } = useAuth();
  const [view, setView] = useState<ActiveView>('hub');
  const [launchMode, setLaunchMode] = useState<GameLaunchMode>('new');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('pokeblocks-theme');
    return saved === 'dmg' ? 'dmg' : 'gba';
  });
  const [scanlines, setScanlines] = useState<boolean>(() => {
    return localStorage.getItem('pokeblocks-scanlines') !== 'off';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pokeblocks-theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('pokeblocks-scanlines', scanlines ? 'on' : 'off');
  }, [scanlines]);

  // Reset back to hub on logout
  useEffect(() => {
    if (!user) {
      setView('hub');
    }
  }, [user]);

  const handleLaunchGame = (mode: GameLaunchMode) => {
    setLaunchMode(mode);
    setView('game');
  };

  const inArena = Boolean(user && view === 'game');

  return (
    <>
      {scanlines && <div className="scanlines-overlay" aria-hidden="true" />}

      <main className={`app-shell ${inArena ? 'arena-mode' : ''}`}>
        {!inArena && (
          <>
            <div
              className={`top-utility-bar ${
                user && view === 'hub' ? 'wide' : ''
              }`}
            >
              <span className="brand-subtitle">V1.0 POKE-BLOCKS</span>
              <div className="utility-chips">
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => setTheme((t) => (t === 'gba' ? 'dmg' : 'gba'))}
                >
                  {theme === 'gba' ? 'THEME: GBA' : 'THEME: DMG'}
                </button>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => setScanlines((s) => !s)}
                >
                  CRT: {scanlines ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <header className="brand-header">
              <div className="pokeball-emblem" aria-hidden="true" />
              <h1 className="brand-title">POKE-BLOCKS</h1>
              <p className="brand-subtitle">
                {user ? 'RETRO TETRIS GAME HUB' : 'RETRO TETRIS TRAINER TERMINAL'}
              </p>
            </header>
          </>
        )}

        {loading ? (
          <DialogBox>
            <div className="loading-screen">
              <div className="pokeball-emblem" aria-hidden="true" />
              <p className="loading-dots" style={{ margin: 0, fontSize: 11 }}>
                LOADING SAVE
              </p>
            </div>
          </DialogBox>
        ) : !user ? (
          <AuthPage />
        ) : view === 'game' ? (
          <GameArena
            mode={launchMode}
            theme={theme}
            onExitToHub={() => setView('hub')}
          />
        ) : (
          <GameHub onLaunchGame={handleLaunchGame} />
        )}
      </main>
    </>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
