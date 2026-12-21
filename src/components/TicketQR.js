'use client';

import { useMemo } from 'react';
import { generateQrMatrix } from '@/lib/qr';

export default function TicketQR({ value, size = 148 }) {
  const matrix = useMemo(() => generateQrMatrix(value), [value]);
  const n = matrix.length;
  const cell = size / (n + 2);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`Ticket QR code for ${value}`}
      className="rounded-xl bg-white p-1.5 shadow-md"
    >
      <rect width={size} height={size} fill="#ffffff" />
      {matrix.map((row, r) =>
        row.map((bit, c) =>
          bit ? (
            <rect
              key={`${r}-${c}`}
              x={(c + 1) * cell}
              y={(r + 1) * cell}
              width={cell + 0.25}
              height={cell + 0.25}
              fill="#0b0f19"
            />
          ) : null
        )
      )}
    </svg>
  );
}
