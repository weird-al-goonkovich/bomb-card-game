import React, { useState } from 'react';
import { motion } from 'framer-motion';

export type SheenTier = 'NONE' | 'GLOSS' | 'HOLO' | 'POLYCHROME';

interface CardMotionProps {
  children: React.ReactNode;
  index?: number;
  selected?: boolean;
  disabled?: boolean;
  holo?: boolean;
  sheenTier?: SheenTier;
  baseRotate?: number;
  className?: string;
  onClick?: () => void;
  onHover?: () => void;
}

/**
 * Balatro-style 3D perspective pointer tilt + dynamic directional drop shadow
 * + tilt-reactive foil/holo/polychrome CSS variables (--pointer-x, --pointer-y, --tilt-deg).
 */
export const CardMotion: React.FC<CardMotionProps> = ({
  children,
  index = 0,
  selected = false,
  disabled = false,
  holo = false,
  sheenTier,
  baseRotate = 0,
  className = '',
  onClick,
  onHover,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, px: 50, py: 50 });
  const [isHovered, setIsHovered] = useState(false);

  const effectiveSheen: SheenTier = sheenTier ?? (holo ? 'HOLO' : 'NONE');

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: -(ny - 0.5) * 24,
      ry: (nx - 0.5) * 24,
      px: Math.round(nx * 100),
      py: Math.round(ny * 100),
    });
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
    onHover?.();
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTilt({ rx: 0, ry: 0, px: 50, py: 50 });
  };

  const idleOffset = (index % 5) * 0.4;
  // Directional drop shadow opposite the tilt/light source
  const shadowX = Math.round(-tilt.ry * 0.45);
  const shadowY = isHovered || selected ? Math.round(14 + tilt.rx * 0.35) : 6;

  const sheenClass =
    effectiveSheen === 'POLYCHROME'
      ? 'sheen-polychrome'
      : effectiveSheen === 'HOLO'
      ? 'sheen-holo'
      : effectiveSheen === 'GLOSS'
      ? 'sheen-gloss'
      : '';

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      initial={{ opacity: 0, y: 20, scale: 0.9 }}
      animate={{
        opacity: disabled ? 0.55 : 1,
        y: selected ? -16 : isHovered ? -12 : [0, -3, 0],
        scale: selected ? 1.06 : isHovered ? 1.04 : 1,
        rotate:
          isHovered || selected
            ? 0
            : [baseRotate - 1.2, baseRotate + 1.2, baseRotate - 1.2],
      }}
      transition={{
        y:
          selected || isHovered
            ? { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 }
            : {
                duration: 2.8 + (index % 3) * 0.35,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: idleOffset,
              },
        rotate:
          selected || isHovered
            ? { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 }
            : {
                duration: 3.4 + (index % 4) * 0.3,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: idleOffset,
              },
        scale: { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 },
        opacity: { duration: 0.16 },
      }}
      style={{
        perspective: 800,
        transformStyle: 'preserve-3d',
      }}
      className={`relative select-none ${className}`}
    >
      <div
        style={
          {
            transform: `perspective(800px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: isHovered
              ? 'transform 55ms linear'
              : 'transform 220ms ease-out',
            filter: `drop-shadow(${shadowX}px ${shadowY}px 6px rgba(0, 0, 0, 0.75))`,
            ['--pointer-x' as string]: `${tilt.px}%`,
            ['--pointer-y' as string]: `${tilt.py}%`,
            ['--tilt-deg' as string]: `${Math.round(115 + tilt.ry * 2)}deg`,
          } as React.CSSProperties
        }
        className={`relative overflow-hidden ${sheenClass}`}
      >
        {children}
      </div>
    </motion.div>
  );
};
