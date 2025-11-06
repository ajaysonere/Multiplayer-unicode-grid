import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Grid from './components/Grid';
import PlayerStatus from './components/PlayerStatus';
import UnicodeInputModal from './components/UnicodeInputModal';
import HistoryPanel from './components/HistoryPanel';

const DEFAULT_GRID_SIZE = 10;
const API_BASE_URL = 'http://localhost:4000';
const PLAYER_ID_STORAGE_KEY = 'unicode-grid-player-id';

export type GridCell = {
  value: string;
  updatedBy: string | null;
  updatedAt: number | null;
};

export type HistoryEntry = {
  row: number;
  col: number;
  value: string;
  updatedBy: string;
  timestamp: number;
};

type PlayerSnapshot = {
  updatesMade: number;
  cooldownUntil: number;
  canUpdate: boolean;
};

type ServerConfig = {
  gridSize: number;
  cooldownMs: number;
};

function createEmptyGrid(size: number): GridCell[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({
      value: '',
      updatedBy: null,
      updatedAt: null,
    })),
  );
}

function ensurePlayerId(): string {
  if (typeof window === 'undefined') {
    return `${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }

  const stored = window.localStorage.getItem(PLAYER_ID_STORAGE_KEY);
  if (stored) return stored;

  const generated =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 10)}`;
  window.localStorage.setItem(PLAYER_ID_STORAGE_KEY, generated);
  return generated;
}

const App: React.FC = () => {
  const playerIdRef = useRef<string>(ensurePlayerId());
  const [grid, setGrid] = useState<GridCell[][]>(() =>
    createEmptyGrid(DEFAULT_GRID_SIZE),
  );
  const [config, setConfig] = useState<ServerConfig>({
    gridSize: DEFAULT_GRID_SIZE,
    cooldownMs: 0,
  });
  const [player, setPlayer] = useState<PlayerSnapshot>({
    updatesMade: 0,
    cooldownUntil: 0,
    canUpdate: true,
  });
  const [onlinePlayers, setOnlinePlayers] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [clock, setClock] = useState<number>(Date.now());
  const [historyPointer, setHistoryPointer] = useState<number>(0);
  const previousHistoryLengthRef = useRef<number>(0);
  const [selectedCell, setSelectedCell] = useState<{
    row: number;
    col: number;
  } | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const totalHistory = history.length;

  useEffect(() => {
    const playerId = playerIdRef.current;
    const events = new EventSource(
      `${API_BASE_URL}/events?playerId=${encodeURIComponent(playerId)}`,
    );

    const assignInit = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (data.playerId && data.playerId !== playerIdRef.current) {
          playerIdRef.current = data.playerId;
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(
              PLAYER_ID_STORAGE_KEY,
              data.playerId as string,
            );
          }
        }
        if (Array.isArray(data.grid)) setGrid(data.grid);
        if (Array.isArray(data.history)) {
          const historyEntries = data.history as HistoryEntry[];
          setHistory(historyEntries);
          setHistoryPointer(historyEntries.length);
          previousHistoryLengthRef.current = historyEntries.length;
        }
        if (data.config) setConfig(data.config as ServerConfig);
        if (data.player) setPlayer(data.player as PlayerSnapshot);
        if (typeof data.onlinePlayers === 'number')
          setOnlinePlayers(data.onlinePlayers as number);
        setError(null);
      } catch (err) {
        console.error('Failed to parse init event', err);
      }
    };

    const handleGridUpdate = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (Array.isArray(data.grid)) setGrid(data.grid);
        if (data.historyEntry) {
          setHistory(prev => [...prev, data.historyEntry as HistoryEntry]);
        }
      } catch (err) {
        console.error('Failed to parse grid update', err);
      }
    };

    const handlePlayerState = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (
          data.playerId &&
          data.playerId === playerIdRef.current &&
          data.player
        ) {
          setPlayer(data.player as PlayerSnapshot);
          setClock(Date.now());
        }
      } catch (err) {
        console.error('Failed to parse player state', err);
      }
    };

    const handleOnlineCount = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (typeof data.onlinePlayers === 'number') {
          setOnlinePlayers(data.onlinePlayers as number);
        }
      } catch (err) {
        console.error('Failed to parse online count', err);
      }
    };

    events.addEventListener('init', assignInit);
    events.addEventListener('grid_update', handleGridUpdate);
    events.addEventListener('player_state', handlePlayerState);
    events.addEventListener('online_count', handleOnlineCount);

    events.onerror = () => {
      setError('Connection lost. Trying to reconnect…');
    };

    return () => {
      events.removeEventListener('init', assignInit);
      events.removeEventListener('grid_update', handleGridUpdate);
      events.removeEventListener('player_state', handlePlayerState);
      events.removeEventListener('online_count', handleOnlineCount);
      events.close();
    };
  }, []);

  useEffect(() => {
    if (config.cooldownMs === 0 || typeof window === 'undefined') return;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [config.cooldownMs]);

  useEffect(() => {
    if (!error || typeof window === 'undefined') return;
    const timeout = window.setTimeout(() => setError(null), 3000);
    return () => window.clearTimeout(timeout);
  }, [error]);

  useEffect(() => {
    const maxPointer = totalHistory;
    setHistoryPointer(prev => {
      if (prev >= previousHistoryLengthRef.current) {
        return maxPointer;
      }
      return Math.min(prev, maxPointer);
    });
    previousHistoryLengthRef.current = maxPointer;
  }, [history, totalHistory]);

  useEffect(() => {
    setGrid(prev =>
      prev.length === config.gridSize
        ? prev
        : createEmptyGrid(config.gridSize),
    );
  }, [config.gridSize]);

  const isLiveView = historyPointer >= totalHistory;

  const cooldownRemaining = useMemo(() => {
    if (!player.cooldownUntil) return 0;
    return Math.max(0, player.cooldownUntil - clock);
  }, [player.cooldownUntil, clock]);

  const playerCanSubmit = useMemo(() => {
    if (!isLiveView || isSubmitting) return false;
    if (player.canUpdate) return true;
    if (config.cooldownMs > 0) {
      return cooldownRemaining <= 0;
    }
    return false;
  }, [
    config.cooldownMs,
    cooldownRemaining,
    isLiveView,
    isSubmitting,
    player.canUpdate,
  ]);

  const gridForDisplay = useMemo(() => {
    if (isLiveView) return grid;
    const snapshot = createEmptyGrid(config.gridSize);
    for (let index = 0; index < historyPointer; index += 1) {
      const entry = history[index];
      if (!entry) continue;
      if (
        entry.row < 0 ||
        entry.row >= config.gridSize ||
        entry.col < 0 ||
        entry.col >= config.gridSize
      ) {
        continue;
      }
      snapshot[entry.row][entry.col] = {
        value: entry.value,
        updatedBy: entry.updatedBy,
        updatedAt: entry.timestamp,
      };
    }
    return snapshot;
  }, [config.gridSize, history, historyPointer, isLiveView, grid]);

  useEffect(() => {
    if (isLiveView) return;
    setSelectedCell(null);
    setShowModal(false);
  }, [isLiveView]);

  useEffect(() => {
    if (playerCanSubmit) return;
    setSelectedCell(null);
    setShowModal(false);
  }, [playerCanSubmit]);

  const handleHistoryPointerChange = useCallback(
    (value: number) => {
      const clamped = Math.max(0, Math.min(value, history.length));
      setHistoryPointer(clamped);
    },
    [history.length],
  );

  const handleCellClick = useCallback(
    (row: number, col: number) => {
      if (!playerCanSubmit) return;
      if (gridForDisplay[row]?.[col]?.value) return;
      setSelectedCell({ row, col });
      setShowModal(true);
    },
    [gridForDisplay, playerCanSubmit],
  );

  const handleSubmitUnicode = async (unicodeChar: string) => {
    if (!selectedCell || !playerCanSubmit) return;
    const { row, col } = selectedCell;
    const playerId = playerIdRef.current;

    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          row,
          col,
          value: unicodeChar,
          playerId,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || 'Unable to update the grid.');
        return;
      }

      if (Array.isArray(payload.grid)) setGrid(payload.grid);
      if (Array.isArray(payload.history)) setHistory(payload.history);
      if (payload.player) setPlayer(payload.player as PlayerSnapshot);
      setError(null);
      setClock(Date.now());
    } catch (err) {
      console.error('Failed to send update', err);
      setError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
      setShowModal(false);
      setSelectedCell(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f9fafb] to-[#e0e7ff] flex flex-col items-center justify-center py-8 px-4 text-center">
      <div className="w-full max-w-4xl mx-auto p-6 rounded-2xl shadow-lg bg-white/80 backdrop-blur-md border border-white/40 flex flex-col items-center gap-6">
        <PlayerStatus
          onlinePlayers={onlinePlayers}
          canUpdate={playerCanSubmit}
          cooldownMs={config.cooldownMs}
          cooldownRemaining={cooldownRemaining}
          isLiveView={isLiveView}
        />
        {error ? (
          <div className="w-full px-4 py-3 rounded-lg bg-red-50 text-red-700 border border-red-200 text-sm text-center">
            {error}
          </div>
        ) : null}
        <Grid
          grid={gridForDisplay}
          onCellClick={handleCellClick}
          canUpdate={playerCanSubmit}
          selectedCell={selectedCell}
        />
        <HistoryPanel
          entries={history}
          pointer={historyPointer}
          onPointerChange={handleHistoryPointerChange}
          isLive={isLiveView}
        />
      </div>
      <UnicodeInputModal
        open={showModal}
        onClose={() => {
          if (!isSubmitting) {
            setShowModal(false);
            setSelectedCell(null);
          }
        }}
        onSubmit={handleSubmitUnicode}
      />
    </div>
  );
};

export default App;
