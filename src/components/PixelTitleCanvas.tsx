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

        // Upgraded Data Center / GPU rack cabinets in each bay
        for (let bi = 0; bi < bays.length; bi++) {
          const bay = bays[bi];
          const rigXs = [bay.x + 16, bay.x + 68, bay.x + 124];
          const colors = ['#F7C348', '#34D399', '#38BDF8'];
          const accent = colors[bi];

          // Overhead cable tray conduit running across the bay ceiling
          ctx.fillStyle = '#141A21';
          ctx.fillRect(bay.x + 6, bay.y + 4, bay.w - 14, 3);
          ctx.fillStyle = bi === 0 ? '#92400E' : accent;
          ctx.fillRect(bay.x + 8, bay.y + 5, bay.w - 18, 1);

          for (let ri = 0; ri < rigXs.length; ri++) {
            const rx = rigXs[ri];
            const ry = bay.y + 9;
            // Fiber conduit drop from ceiling tray
            ctx.fillStyle = '#334155';
            ctx.fillRect(rx + 6, bay.y + 6, 2, 4);
            ctx.fillStyle = accent;
            ctx.fillRect(rx + 18, bay.y + 6, 1, 4);

            // Cabinet shadow + outer steel silhouette
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(rx + 2, ry + 2, 26, 24);
            ctx.fillStyle = '#0B1016';
            ctx.fillRect(rx - 1, ry - 1, 28, 26);
            ctx.fillStyle = '#25313D';
            ctx.fillRect(rx, ry, 26, 24);
            // Crown highlight
            ctx.fillStyle = '#64748B';
            ctx.fillRect(rx, ry, 26, 2);
            ctx.fillStyle = '#CBD5E1';
            ctx.fillRect(rx + 2, ry, 10, 1);
            // Vertical LED edge bars
            ctx.fillStyle = accent;
            ctx.fillRect(rx + 1, ry + 3, 1, 19);
            ctx.fillRect(rx + 24, ry + 3, 1, 19);
            // Recessed bay
            ctx.fillStyle = '#090E14';
            ctx.fillRect(rx + 3, ry + 3, 20, 19);

            // 4 stacked 1U/2U blades with rippling activity LEDs
            for (let row = 0; row < 4; row++) {
              const sy = ry + 4 + row * 4;
              ctx.fillStyle = '#1E293B';
              ctx.fillRect(rx + 4, sy, 18, 3);
              ctx.fillStyle = '#0B1218';
              ctx.fillRect(rx + 5, sy + 1, 7, 1);
              for (let col = 0; col < 3; col++) {
                const wave = Math.sin(t * 7 + bi * 2 + ri + row * 1.4 + col * 1.3);
                ctx.fillStyle = wave > 0.6 ? '#FFFFFF' : wave > -0.15 ? accent : '#131D26';
                ctx.fillRect(rx + 14 + col * 3, sy + 1, 2, 1);
              }
            }
            // Glass door diagonal specular sheen
            ctx.fillStyle = 'rgba(224,242,254,0.12)';
            ctx.fillRect(rx + 5, ry + 4, 2, 16);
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
            ctx.fillStyle = accent;
            ctx.fillRect(cx, cy, 3, 3);
            ctx.fillStyle = '#FFF8D6';
            ctx.fillRect(cx, cy, 1, 1);
          }

          // Upgraded articulated NPC engineer/miner patrolling bay
          const walkSpan = 96;
          const phase = t * (0.62 + bi * 0.12) + bi * 1.7;
          const rawSpeed = Math.abs(Math.cos(phase));
          const mx = bay.x + 34 + Math.floor(((Math.sin(phase) + 1) * 0.5) * walkSpan);
          const my = bay.y + bay.h - 9;
          const dir = Math.cos(phase) >= 0 ? 1 : -1;
          const stride = Math.floor(t * 8 + bi) % 4;
          const legSwing = stride === 1 ? 2 : stride === 3 ? -2 : 0;
          const bob = rawSpeed > 0.2 && (stride === 1 || stride === 3) ? -1 : 0;
          const isTech = bi >= 1;

          // Contact shadow
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(mx - 1, my - 1, 9, 2);

          // Headlamp cone or tablet glow
          ctx.fillStyle = isTech ? 'rgba(52, 211, 153, 0.20)' : 'rgba(255, 228, 132, 0.24)';
          if (dir > 0) {
            ctx.fillRect(mx + 6, my - 12 + bob, 14, 4);
            ctx.fillRect(mx + 10, my - 14 + bob, 12, 8);
          } else {
            ctx.fillRect(mx - 14, my - 12 + bob, 14, 4);
            ctx.fillRect(mx - 16, my - 14 + bob, 12, 8);
          }

          // Backpack
          ctx.fillStyle = isTech ? '#334155' : '#78350F';
          ctx.fillRect(dir > 0 ? mx - 2 : mx + 6, my - 10 + bob, 2, 5);

          // Articulated legs + boots
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(mx + 1 - legSwing, my - 4 + bob, 2, 4);
          ctx.fillRect(mx + 4 + legSwing, my - 4 + bob, 2, 4);
          ctx.fillStyle = '#64748B';
          ctx.fillRect(mx + 4 + legSwing, my - 1 + bob, 2, 1);

          // Torso with crisp dark outline + reflective safety stripe
          ctx.fillStyle = '#0B0F14';
          ctx.fillRect(mx - 1, my - 11 + bob, 9, 7);
          ctx.fillStyle = isTech ? (bi === 2 ? '#0E7490' : '#1E3A5F') : '#EA580C';
          ctx.fillRect(mx, my - 10 + bob, 7, 5);
          ctx.fillStyle = isTech ? accent : '#FEF08A';
          ctx.fillRect(mx, my - 7 + bob, 7, 1);

          // Held tool (diagnostic tablet or tiny pickaxe)
          if (isTech) {
            ctx.fillStyle = accent;
            ctx.fillRect(dir > 0 ? mx + 7 : mx - 2, my - 9 + bob, 2, 3);
          } else {
            ctx.fillStyle = '#92400E';
            ctx.fillRect(dir > 0 ? mx + 7 : mx - 2, my - 11 + bob, 1, 5);
            ctx.fillStyle = '#CBD5E1';
            ctx.fillRect(dir > 0 ? mx + 6 : mx - 3, my - 12 + bob, 3, 2);
          }

          // Head & helmet/visor
          ctx.fillStyle = '#F2C19B';
          ctx.fillRect(mx + 1, my - 14 + bob, 5, 3);
          ctx.fillStyle = '#18100A';
          ctx.fillRect(dir > 0 ? mx + 4 : mx + 2, my - 13 + bob, 1, 1);
          ctx.fillStyle = isTech ? '#E2E8F0' : '#FACC15';
          ctx.fillRect(mx, my - 16 + bob, 7, 2);
          ctx.fillStyle = isTech ? '#38BDF8' : '#FFFBEB';
          ctx.fillRect(dir > 0 ? mx + 4 : mx + 1, my - 15 + bob, 2, 1);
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
