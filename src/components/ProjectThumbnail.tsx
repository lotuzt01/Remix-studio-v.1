import { useState } from 'react';
import { Clapperboard } from 'lucide-react';

interface ProjectThumbnailProps {
  src?: string;
  alt: string;
  title: string;
  accentGradient?: string;
  className?: string;
}

export function ProjectThumbnail({
  src,
  alt,
  title,
  accentGradient = 'from-sky-600/30 via-blue-950/60 to-slate-950',
  className = '',
}: ProjectThumbnailProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br ${accentGradient} p-4 text-center ${className}`}
      >
        <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 border border-sky-400/20">
          <Clapperboard className="h-5 w-5" />
        </div>
        <span className="line-clamp-2 text-xs font-semibold text-slate-200">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
