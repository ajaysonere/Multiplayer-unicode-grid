import React, { useMemo } from 'react';
import { GridCell } from '../App';

interface GridProps {
  grid: GridCell[][];
  onCellClick: (row: number, col: number) => void;
  canUpdate: boolean;
  selectedCell: { row: number; col: number } | null;
}

const Grid: React.FC<GridProps> = ({
  grid,
  onCellClick,
  canUpdate,
  selectedCell,
}) => {
  const gridSize = useMemo(() => grid.length, [grid]);

  const cellSize = useMemo(() => 'clamp(2.4rem, 5vw, 3.4rem)', []);

  const gridStyle = useMemo(
    () => ({
      gridTemplateColumns: `repeat(${gridSize}, ${cellSize})`,
      gridTemplateRows: `repeat(${gridSize}, ${cellSize})`,
    }),
    [cellSize, gridSize],
  );

  return (
    <div
      className="grid gap-2 bg-white rounded-xl shadow-inner p-4 mx-auto justify-items-center overflow-x-auto"
      style={gridStyle}
    >
      {grid.map((row, rowIdx) =>
        row.map((cell, colIdx) => {
          const isSelected =
            selectedCell?.row === rowIdx && selectedCell?.col === colIdx;
          const isFilled = Boolean(cell.value);
          const disabled = isFilled || !canUpdate;
          const isAccent = (rowIdx + colIdx) % 2 === 0;

          const paletteClass = (() => {
            if (isFilled) {
              return 'bg-indigo-200 text-indigo-900 border border-indigo-300 cursor-not-allowed shadow-inner';
            }
            if (disabled) {
              return isAccent
                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                : 'bg-slate-200 text-slate-500 border border-slate-300 cursor-not-allowed';
            }
            return isAccent
              ? 'bg-teal-50 hover:bg-teal-200 text-teal-800 border border-teal-200'
              : 'bg-violet-50 hover:bg-violet-200 text-violet-800 border border-violet-200';
          })();

          return (
            <button
              key={`${rowIdx}-${colIdx}`}
              className={`relative w-full h-full flex items-center justify-center text-xl font-semibold rounded-lg transition-transform transition-colors duration-150 ease-out aspect-square focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 ${paletteClass} ${
                isSelected ? 'ring-2 ring-indigo-400 scale-105 shadow-md' : ''
              } ${!disabled ? 'hover:shadow-lg' : ''}`}
              disabled={disabled}
              onClick={() => onCellClick(rowIdx, colIdx)}
              aria-label={`Grid cell ${rowIdx + 1}, ${colIdx + 1}`}
              title={
                cell.updatedBy
                  ? `Placed by ${cell.updatedBy}`
                  : `Row ${rowIdx + 1}, Column ${colIdx + 1}`
              }
            >
              <span className="pointer-events-none select-none">{cell.value}</span>
              {cell.updatedBy ? (
                <span className="absolute bottom-1 right-1 text-[10px] text-indigo-500">
                  {cell.updatedBy.slice(0, 4)}
                </span>
              ) : null}
            </button>
          );
        }),
      )}
    </div>
  );
};

export default Grid;
