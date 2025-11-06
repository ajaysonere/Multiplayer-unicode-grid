import React, { useState, useRef, useEffect } from 'react';

interface UnicodeInputModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (unicodeChar: string) => void;
}

const UnicodeInputModal: React.FC<UnicodeInputModalProps> = ({
  open,
  onClose,
  onSubmit,
}) => {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setInput('');
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim().length === 0) return;
    onSubmit(input.trim()[0]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-xl shadow-lg p-6 w-80">
        <h2 className="text-lg font-bold mb-2 text-blue-700">Enter a Unicode Character</h2>
        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="text"
            maxLength={2}
            className="w-full border border-gray-300 rounded px-3 py-2 text-2xl text-center focus:outline-none focus:ring-2 focus:ring-blue-400"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="e.g. 😊"
            required
            aria-label="Unicode character"
          />
          <div className="flex justify-end gap-2 mt-4">
            <button
              type="button"
              className="px-3 py-1 rounded bg-gray-200 hover:bg-gray-300 text-gray-700"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            >
              Submit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UnicodeInputModal;
