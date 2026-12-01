import React, { useEffect, useState } from 'react';
import { Footprints } from 'lucide-react';

interface ShoeImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
}

export const ShoeImage: React.FC<ShoeImageProps> = ({
  src,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#ECEBE6] to-[#DFDDD5] text-slate-600 p-4 ${className}`}
        aria-label={alt}
      >
        <Footprints className="w-8 h-8 opacity-40 mb-2" />
        <span className="text-xs font-medium text-center line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    </div>
  );
};

interface CountdownTimerProps {
  endsAt?: string | null;
  label?: string;
  compact?: boolean;
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({ endsAt, label, compact = false }) => {
  const [remaining, setRemaining] = useState<string>('');

  useEffect(() => {
    if (!endsAt) {
      setRemaining('');
      return;
    }
    const update = () => {
      const diff = new Date(endsAt).getTime() - Date.now();
      if (Number.isNaN(diff) || diff <= 0) {
        setRemaining('');
        return;
      }
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      if (days > 0) {
        setRemaining(`${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`);
      } else {
        setRemaining(
          `${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`
        );
      }
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [endsAt]);

  if (!remaining) return null;

  return (
    <span
      className={`font-mono tabular-nums inline-flex items-center gap-1.5 ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      {label ? <span className="font-sans font-medium">{label}</span> : null}
      {label ? <span aria-hidden="true">·</span> : null}
      <span>{remaining}</span>
    </span>
  );
};
