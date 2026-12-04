import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export type SheenTier = 'NONE' | 'GLOSS' | 'HOLO' | 'POLYCHROME';

interface CardMotionProps {
  children: React.ReactNode;
  index?: number;
  selected?: boolean;
  disabled?: boolean;
  frozen?: boolean;
  holo?: boolean;
  sheenTier?: SheenTier;
  baseRotate?: number;
  className?: string;
  onClick?: () => void;
  onHover?: () => void;
}

/**
 * Inner Visual Wrapper:
 * Handles 3D perspective tilt (rotateX/rotateY), idle breathing float, and hover lift.
 * Immediately freezes tilt/hover/idle bobbing when `frozen === true` (e.g., while dragging)
 * so nothing ever fights pointer coordinates.
 */
export const CardMotion: React.FC<CardMotionProps> = ({
  children,
  index = 0,
  selected = false,
  disabled = false,
  frozen = false,
  holo = false,
  sheenTier,
  baseRotate = 0,
  className = '',
  onClick,
  onHover,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, px: 50, py: 50 });
  const [isHovered, setIsHovered] = useState(false);

  // Immediately reset tilt & hover the instant card is frozen (drag started)
  useEffect(() => {
    if (frozen) {
      setIsHovered(false);
      setTilt({ rx: 0, ry: 0, px: 50, py: 50 });
    }
  }, [frozen]);

  const effectiveSheen: SheenTier = sheenTier ?? (holo ? 'HOLO' : 'NONE');

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (frozen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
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
    if (frozen) return;
    setIsHovered(true);
    onHover?.();
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTilt({ rx: 0, ry: 0, px: 50, py: 50 });
  };

  const idleOffset = (index % 5) * 0.4;
  const shadowX = frozen ? 0 : Math.round(-tilt.ry * 0.45);
  const shadowY = frozen
    ? 0
    : isHovered || selected
    ? Math.round(14 + tilt.rx * 0.35)
    : 6;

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
      animate={
        frozen
          ? {
              opacity: disabled ? 0.65 : 1,
              y: 0,
              scale: 1,
              rotate: 0,
            }
          : {
              opacity: disabled ? 0.55 : 1,
              y: selected ? -16 : isHovered ? -12 : [0, -3, 0],
              scale: selected ? 1.06 : isHovered ? 1.04 : 1,
              rotate:
                isHovered || selected
                  ? 0
                  : [baseRotate - 1.2, baseRotate + 1.2, baseRotate - 1.2],
            }
      }
      transition={
        frozen
          ? { duration: 0.08 }
          : {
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
            }
      }
      style={{
        perspective: 800,
        transformStyle: 'preserve-3d',
      }}
      className={`relative select-none ${className}`}
    >
      <div
        style={
          {
            transform: frozen
              ? 'none'
              : `perspective(800px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: frozen
              ? 'none'
              : isHovered
              ? 'transform 55ms linear'
              : 'transform 220ms ease-out',
            filter: frozen
              ? undefined
              : `drop-shadow(${shadowX}px ${shadowY}px 6px rgba(0, 0, 0, 0.75))`,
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
