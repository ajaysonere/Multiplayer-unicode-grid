import React, { useMemo } from 'react';
import { HistoryEntry } from '../App';

interface HistoryPanelProps {
  entries: HistoryEntry[];
  pointer: number;
  onPointerChange: (value: number) => void;
  isLive: boolean;
}

const formatTimestamp = (timestamp: number) => {
  const date = new Date(timestamp);
  return `${date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })}.${date.getMilliseconds().toString().padStart(3, '0')}`;
};

const HistoryPanel: React.FC<HistoryPanelProps> = ({
  entries,
  pointer,
  onPointerChange,
  isLive,
}) => {
  const max = entries.length;
  const clampedPointer = Math.min(pointer, max);
  const activeIndex = clampedPointer > 0 ? clampedPointer - 1 : -1;

  const displayedEntries = useMemo(() => {
    return [...entries]
      .map((entry, index) => ({ entry, index }))
      .reverse()
      .slice(0, 12);
  }, [entries]);

  return (
    <div className="w-full mt-6 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 shadow-inner flex flex-col items-center text-center gap-4">
      <div className="flex items-center justify-between gap-4 w-full max-w-xs">
        <h2 className="text-sm font-semibold text-indigo-600 uppercase tracking-wide mx-auto">
          History Timeline
        </h2>
        <button
          type="button"
          onClick={() => onPointerChange(max)}
          className="text-xs font-medium text-indigo-700 hover:text-indigo-900 underline disabled:text-gray-400"
          disabled={isLive}
        >
          Go Live
        </button>
      </div>
      <div className="w-full max-w-xs">
        <input
          type="range"
          min={0}
          max={max}
          step={1}
          value={clampedPointer}
          onChange={event => onPointerChange(Number(event.currentTarget.value))}
          className="w-full accent-indigo-500"
          aria-label="Scrub grid history"
        />
        <div className="mt-2 flex justify-between text-xs text-gray-600">
          <span>Start</span>
          <span>{isLive ? 'Live' : `Step ${clampedPointer}/${max}`}</span>
        </div>
      </div>
      <ul className="w-full max-w-md mt-2 space-y-2 max-h-64 overflow-y-auto pr-1">
        {displayedEntries.length === 0 ? (
          <li className="text-xs text-gray-500 italic">
            No updates yet. Be the first to mark the grid!
          </li>
        ) : (
          displayedEntries.map(({ entry, index }) => {
            const isActive = index === activeIndex;
            return (
              <li
                key={`${entry.row}-${entry.col}-${entry.timestamp}`}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                  isActive
                    ? 'border-indigo-400 bg-white text-indigo-700 shadow-sm'
                    : 'border-white/60 bg-white/70 text-gray-600 hover:border-indigo-200'
                }`}
              >
                <span className="font-medium text-gray-700">
                  {entry.value}{' '}
                  <span className="text-gray-400">
                    → ({entry.row + 1}, {entry.col + 1})
                  </span>
                </span>
                <span className="text-[10px] uppercase tracking-wider text-gray-500">
                  {formatTimestamp(entry.timestamp)}
                </span>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
};

export default HistoryPanel;
