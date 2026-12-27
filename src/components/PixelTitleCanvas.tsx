import React, { useEffect, useRef } from 'react';

// Live 16-bit pixel-art underground mine cross-section rendered on an integer virtual grid (320x180)
const VW = 320;
const VH = 180;

export const PixelTitleCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = VW;
    canvas.height = VH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const bg = document.createElement('canvas');
    bg.width = VW;
    bg.height = VH;
    const b = bg.getContext('2d')!;
    b.imageSmoothingEnabled = false;

    // Deep earth / basalt sky-less cross section
    b.fillStyle = '#120E0B';
    b.fillRect(0, 0, VW, VH);

    // Dithered soil & rock strata bands across background
    const strata = [
      { y: 0, h: 36, c1: '#1E1712', c2: '#18120E' },
      { y: 36, h: 46, c1: '#281E17', c2: '#1F1712' },
      { y: 82, h: 52, c1: '#211B18', c2: '#191412' },
      { y: 134, h: 46, c1: '#181412', c2: '#110E0C' },
    ];
    for (const s of strata) {
      b.fillStyle = s.c1;
      b.fillRect(0, s.y, VW, s.h);
      // Pixel dither seam
      b.fillStyle = s.c2;
      for (let x = 0; x < VW; x += 2) {
        if ((x / 2) % 2 === 0) b.fillRect(x, s.y + s.h - 2, 2, 2);
        b.fillRect(x + ((s.y % 4 === 0 ? 1 : 0)), s.y + s.h - 4, 1, 1);
      }
      // Subtle rock bricks
      b.fillStyle = 'rgba(0,0,0,0.22)';
      for (let ry = s.y + 4; ry < s.y + s.h - 4; ry += 10) {
        const off = ((ry / 10) % 2) * 8;
        for (let rx = off; rx < VW; rx += 18) {
          if ((rx + ry) % 3 === 0) {
            b.fillRect(rx, ry, 14, 7);
          }
        }
      }
    }

    // Left rocky cliff wall framing negative space for title lockup
    b.fillStyle = '#0D0A08';
    b.fillRect(0, 0, 128, VH);
    for (let y = 0; y < VH; y += 6) {
      const jagged = 122 + ((y * 7) % 14);
      b.fillStyle = '#19130F';
      b.fillRect(jagged - 8, y, 10, 6);
      b.fillStyle = '#0D0A08';
      b.fillRect(0, y, jagged - 8, 6);
    }

    // Excavated right-side timber & steel shaft bays (3 tiers stacked)
    const bays = [
      { x: 142, y: 24, w: 168, h: 42 },
      { x: 142, y: 74, w: 168, h: 42 },
      { x: 142, y: 124, w: 168, h: 42 },
    ];
    for (const bay of bays) {
      // Dark interior room
      b.fillStyle = '#251D17';
      b.fillRect(bay.x, bay.y, bay.w, bay.h);
      // Brick wall courses
      b.fillStyle = '#332820';
      for (let wy = bay.y + 4; wy < bay.y + bay.h - 6; wy += 6) {
        const off = ((wy - bay.y) % 12 === 0) ? 0 : 6;
        for (let wx = bay.x + off; wx < bay.x + bay.w - 4; wx += 12) {
          if ((wx + wy) % 5 !== 0) {
            b.fillRect(wx + 1, wy, 10, 4);
          }
        }
      }
      // Wooden / steel beam border
      b.fillStyle = '#5B4028';
      b.fillRect(bay.x - 2, bay.y - 3, bay.w + 4, 4);
      b.fillRect(bay.x - 2, bay.y + bay.h - 4, bay.w + 4, 5);
      // Vertical pillars
      b.fillStyle = '#4B3624';
      b.fillRect(bay.x, bay.y, 4, bay.h);
      b.fillRect(bay.x + 56, bay.y, 4, bay.h);
      b.fillRect(bay.x + 114, bay.y, 4, bay.h);
      b.fillRect(bay.x + bay.w - 4, bay.y, 4, bay.h);
      // Rivets
      b.fillStyle = '#7A5B3A';
      b.fillRect(bay.x + 10, bay.y - 2, 1, 1);
      b.fillRect(bay.x + 40, bay.y - 2, 1, 1);
      b.fillRect(bay.x + 80, bay.y - 2, 1, 1);
      b.fillRect(bay.x + 130, bay.y - 2, 1, 1);
      // Conveyor bed
      b.fillStyle = '#14110F';
      b.fillRect(bay.x + 6, bay.y + bay.h - 9, bay.w - 12, 5);
    }

    // Vertical elevator shaft on right connecting bays
    b.fillStyle = '#1A1613';
    b.fillRect(306, 16, 14, 154);
    b.fillStyle = '#4B453F';
    b.fillRect(306, 16, 2, 154);

    // Crates & ore props
    b.fillStyle = '#6D4C2F';
    b.fillRect(150, 51, 8, 8);
    b.fillStyle = '#47301C';
    b.fillRect(151, 52, 6, 6);
    b.fillStyle = '#8F6B43';
    b.fillRect(151, 54, 6, 1);

    let rafId = 0;
    let last = performance.now();
    let t = 0;
    let acc = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      acc += dt * 1000;
      if (acc >= 66) {
        t += acc / 1000;
        acc = 0;

        ctx.drawImage(bg, 0, 0);

        // Glowing lanterns & pixel light pools
        const lamps = [
          { x: 174, y: 31 },
          { x: 230, y: 31 },
          { x: 280, y: 31 },
          { x: 174, y: 81 },
          { x: 230, y: 81 },
          { x: 280, y: 81 },
          { x: 174, y: 131 },
          { x: 230, y: 131 },
        ];
        for (let i = 0; i < lamps.length; i++) {
          const l = lamps[i];
          const flicker = Math.sin(t * 5 + i * 2.1) > 0.2 ? 0.16 : 0.12;
          ctx.fillStyle = `rgba(247, 195, 72, ${flicker})`;
          ctx.fillRect(l.x - 16, l.y + 2, 32, 16);
          ctx.fillStyle = `rgba(255, 224, 130, ${flicker * 1.4})`;
          ctx.fillRect(l.x - 8, l.y, 16, 10);
          ctx.fillStyle = '#1E1813';
          ctx.fillRect(l.x - 1, l.y - 5, 2, 5);
          ctx.fillRect(l.x - 3, l.y, 6, 2);
          ctx.fillStyle = '#FFE484';
          ctx.fillRect(l.x - 2, l.y + 2, 4, 3);
        }

        // Stacked pixel GPU / ASIC racks in each bay
        for (let bi = 0; bi < bays.length; bi++) {
          const bay = bays[bi];
          const rigXs = [bay.x + 18, bay.x + 68, bay.x + 124];
          for (let ri = 0; ri < rigXs.length; ri++) {
            const rx = rigXs[ri];
            const ry = bay.y + 13;
            ctx.fillStyle = '#1D2024';
            ctx.fillRect(rx, ry, 24, 21);
            ctx.fillStyle = '#4B5563';
            ctx.fillRect(rx, ry, 24, 2);
            ctx.fillStyle = '#111317';
            ctx.fillRect(rx + 2, ry + 4, 20, 15);
            // Blinking pixel LEDs
            const colors = ['#F7C348', '#34D399', '#38BDF8'];
            for (let row = 0; row < 3; row++) {
              for (let col = 0; col < 4; col++) {
                const on = Math.sin(t * 7 + bi * 2 + ri + row * 1.4 + col * 1.9) > -0.15;
                ctx.fillStyle = on ? colors[bi] : '#2A2F36';
                ctx.fillRect(rx + 4 + col * 4, ry + 6 + row * 4, 2, 2);
              }
            }
          }

          // Conveyor pixel coins moving across floor
          const beltOff = Math.floor(t * 20 + bi * 9) % 8;
          ctx.fillStyle = '#423931';
          for (let bx = bay.x + 8 + beltOff; bx < bay.x + bay.w - 10; bx += 8) {
            ctx.fillRect(bx, bay.y + bay.h - 8, 3, 3);
          }
          for (let ci = 0; ci < 5; ci++) {
            const cx = bay.x + 10 + (Math.floor(t * 16 + ci * 32 + bi * 11) % (bay.w - 22));
            const cy = bay.y + bay.h - 11;
            ctx.fillStyle = '#241504';
            ctx.fillRect(cx - 1, cy - 1, 5, 5);
            ctx.fillStyle = bi === 2 ? '#38BDF8' : bi === 1 ? '#34D399' : '#F7C348';
            ctx.fillRect(cx, cy, 3, 3);
            ctx.fillStyle = '#FFF8D6';
            ctx.fillRect(cx, cy, 1, 1);
          }

          // Pixel miner sprite patrolling bay
          const walkSpan = 96;
          const phase = t * (0.65 + bi * 0.12) + bi * 1.7;
          const mx = bay.x + 36 + Math.floor(((Math.sin(phase) + 1) * 0.5) * walkSpan);
          const my = bay.y + bay.h - 10;
          const dir = Math.cos(phase) >= 0 ? 1 : -1;
          const step = Math.floor(t * 8) % 2;

          // Headlamp beam
          ctx.fillStyle = 'rgba(255, 228, 132, 0.22)';
          if (dir > 0) {
            ctx.fillRect(mx + 5, my - 11, 14, 3);
            ctx.fillRect(mx + 9, my - 13, 12, 7);
          } else {
            ctx.fillRect(mx - 15, my - 11, 14, 3);
            ctx.fillRect(mx - 17, my - 13, 12, 7);
          }

          // Boots
          ctx.fillStyle = '#1D1815';
          ctx.fillRect(mx + (step ? 0 : 1), my - 3, 2, 3);
          ctx.fillRect(mx + (step ? 3 : 2), my - 3, 2, 3);
          // Torso
          ctx.fillStyle = bi === 1 ? '#38BDF8' : '#E07A2F';
          ctx.fillRect(mx, my - 8, 5, 5);
          // Head
          ctx.fillStyle = '#E2A679';
          ctx.fillRect(mx + 1, my - 11, 4, 3);
          // Hard hat
          ctx.fillStyle = '#F7C348';
          ctx.fillRect(mx, my - 13, 6, 2);
          ctx.fillStyle = '#FFF4C2';
          ctx.fillRect(dir > 0 ? mx + 4 : mx + 1, my - 12, 1, 1);
        }

        // Elevator car bobbing inside far-right shaft
        const ey = 28 + Math.floor(((Math.sin(t * 0.7) + 1) * 0.5) * 116);
        ctx.fillStyle = '#6B553A';
        ctx.fillRect(309, ey, 9, 14);
        ctx.fillStyle = '#F7C348';
        ctx.fillRect(311, ey + 2, 5, 4);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={VW}
      height={VH}
      className="pixelated absolute inset-0 w-full h-full object-cover"
      aria-label="Animated pixel-art underground cryptocurrency mining shaft"
    />
  );
};
