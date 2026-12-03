import React, { useState } from 'react';
import { motion } from 'framer-motion';

interface CardMotionProps {
  children: React.ReactNode;
  index?: number;
  selected?: boolean;
  disabled?: boolean;
  holo?: boolean;
  baseRotate?: number;
  className?: string;
  onClick?: () => void;
  onHover?: () => void;
}

/**
 * Balatro-style 3D perspective pointer tilt + idle sinusoidal breathing float
 * + snappy spring physics (stiffness: 420, damping: 26, mass: 0.7).
 */
export const CardMotion: React.FC<CardMotionProps> = ({
  children,
  index = 0,
  selected = false,
  disabled = false,
  holo = false,
  baseRotate = 0,
  className = '',
  onClick,
  onHover,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -py * 22,
      ry: px * 22,
    });
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
    onHover?.();
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTilt({ rx: 0, ry: 0 });
  };

  const idleOffset = (index % 5) * 0.4;

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      initial={{ opacity: 0, y: 24, scale: 0.88 }}
      animate={{
        opacity: disabled ? 0.55 : 1,
        y: selected ? -18 : isHovered ? -14 : [0, -3, 0],
        scale: selected ? 1.07 : isHovered ? 1.05 : 1,
        rotate: isHovered || selected ? 0 : [baseRotate - 1.2, baseRotate + 1.2, baseRotate - 1.2],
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
        opacity: { duration: 0.18 },
      }}
      style={{
        perspective: 800,
        transformStyle: 'preserve-3d',
      }}
      className={`relative select-none ${className}`}
    >
      <div
        style={{
          transform: `perspective(800px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: isHovered ? 'transform 60ms linear' : 'transform 220ms ease-out',
        }}
        className={`relative ${holo ? 'holo-sheen overflow-hidden' : ''}`}
      >
        {children}
      </div>
    </motion.div>
  );
};
