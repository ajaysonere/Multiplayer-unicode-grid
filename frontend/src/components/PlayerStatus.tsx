import React, { useMemo } from 'react';

interface PlayerStatusProps {
  onlinePlayers: number;
  canUpdate: boolean;
  cooldownMs: number;
  cooldownRemaining: number;
  isLiveView: boolean;
}

const PlayerStatus: React.FC<PlayerStatusProps> = ({
  onlinePlayers,
  canUpdate,
  cooldownMs,
  cooldownRemaining,
  isLiveView,
}) => {
  const statusText = useMemo(() => {
    if (!isLiveView) {
      return 'Viewing history — live updates and submissions are paused.';
    }

    if (canUpdate) {
      return cooldownMs > 0
        ? 'You can update a cell now.'
        : 'You have one shot—choose wisely!';
    }

    if (cooldownMs === 0) {
      return 'Update limit reached for this session.';
    }

    if (cooldownRemaining > 0) {
      const seconds = Math.ceil(cooldownRemaining / 1000);
      const minutes = Math.floor(seconds / 60);
      const remainder = seconds % 60;
      return `Cooldown active: ${minutes
        .toString()
        .padStart(2, '0')}:${remainder
        .toString()
        .padStart(2, '0')} remaining.`;
    }

    return 'Cooldown finished. You can take another turn.';
  }, [canUpdate, cooldownMs, cooldownRemaining, isLiveView]);

  return (
    <div className="flex flex-col gap-3 px-4 py-3 rounded-xl bg-white/60 shadow items-center text-center">
      <div className="flex flex-col items-center gap-1">
        <span className="font-bold text-xl text-blue-700 tracking-tight uppercase">
          Unicode Grid
        </span>
        <span className="flex items-center gap-2 text-gray-600 text-sm">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          {onlinePlayers} online
        </span>
      </div>
      <p className="text-sm text-gray-600">{statusText}</p>
    </div>
  );
};

export default PlayerStatus;
