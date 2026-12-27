import React, { useEffect, useRef } from 'react';
import { drawPixelSprite, type PixelSpriteData } from '../game/pixelSprites';

interface PixelSpriteProps {
  sprite: PixelSpriteData;
  size?: number;
  className?: string;
  label?: string;
}

export const PixelSprite: React.FC<PixelSpriteProps> = ({
  sprite,
  size = 48,
  className = '',
  label,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = sprite.width;
    canvas.height = sprite.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, sprite.width, sprite.height);
    drawPixelSprite(ctx, sprite, 0, 0, 1);
  }, [sprite]);

  return (
    <canvas
      ref={ref}
      width={sprite.width}
      height={sprite.height}
      style={{ width: size, height: size }}
      className={`pixelated block shrink-0 ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
};
