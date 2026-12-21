'use client';

import { useState } from 'react';

export default function MoviePoster({ src, alt, gradient = 'from-rose-700 to-slate-950', className = '' }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${gradient} ${className}`}>
      {src && !failed && (
        <img
          src={src}
          alt={alt || 'Movie poster'}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      )}
    </div>
  );
}
