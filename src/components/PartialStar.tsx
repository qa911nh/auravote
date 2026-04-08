import { useMemo } from "react";
import { Star } from "lucide-react";

let counter = 0;

interface PartialStarProps {
  fill: number; // 0 to 1
  size?: string; // tailwind size class e.g. "h-8 w-8"
}

const PartialStar = ({ fill, size = "h-8 w-8" }: PartialStarProps) => {
  const clampedFill = Math.max(0, Math.min(1, fill));
  const id = useMemo(() => `star-grad-${++counter}`, []);

  if (clampedFill <= 0) {
    return <Star className={size} style={{ stroke: '#9ca3af', strokeWidth: 1 }} />;
  }
  if (clampedFill >= 1) {
    return <Star className={`${size} fill-yellow-400`} style={{ stroke: '#9ca3af', strokeWidth: 1 }} />;
  }

  return (
    <span className="relative inline-block">
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id={id}>
            <stop offset={`${clampedFill * 100}%`} stopColor="#facc15" />
            <stop offset={`${clampedFill * 100}%`} stopColor="transparent" />
          </linearGradient>
        </defs>
      </svg>
      <Star className={size} style={{ fill: `url(#${id})`, stroke: '#9ca3af', strokeWidth: 1 }} />
    </span>
  );
};

export default PartialStar;
