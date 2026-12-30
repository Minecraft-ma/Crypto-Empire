import { getNpcBlinkOpen, getNpcWalkFrame, type NpcAgent, type NpcArchetype } from '../../game/npcBehavior';
import type { FloorDefinition } from '../../game/types';

export type ServerVisualVariant = 'bunker' | 'immersion' | 'cryo' | 'subsea';

export function getServerVisualVariant(floorId: number): ServerVisualVariant {
  if (floorId === 7) return 'immersion';
  if (floorId === 12) return 'cryo';
  if (floorId === 13) return 'subsea';
  return 'bunker';
}

export function getNpcArchetypeForFloor(
  floor: FloorDefinition,
  isSupervisorSlot: boolean
): NpcArchetype {
  if (isSupervisorSlot) return 'supervisor';
  if (floor.machineCategory === 'server') return 'tech';
  if (floor.machineCategory === 'quantum' || floor.machineCategory === 'experimental') {
    return 'quantum';
  }
  return 'miner';
}

/**
 * Draws architectural Data Center infrastructure onto the cached bay backdrop:
 * overhead steel cable tray ladder, fiber conduits, cold-aisle glass header rail,
 * and recessed raised-floor cooling vent grates.
 */
export function drawDataCenterBackdropExtras(
  b: CanvasRenderingContext2D,
  shaftW: number,
  vw: number,
  ceilH: number,
  deckY: number,
  variant: ServerVisualVariant,
  unlocked: boolean
) {
  const accent =
    variant === 'immersion'
      ? '#60A5FA'
      : variant === 'cryo'
      ? '#7DD3FC'
      : variant === 'subsea'
      ? '#2DD4BF'
      : '#34D399';
  const cableA = variant === 'cryo' ? '#38BDF8' : variant === 'subsea' ? '#14B8A6' : '#10B981';
  const cableB = variant === 'cryo' ? '#E0F2FE' : '#F59E0B';

  // 1. Subtle architectural cleanroom vertical wall panels behind server bays
  for (let px = shaftW + 24; px < vw - 48; px += 62) {
    b.fillStyle = 'rgba(15, 28, 30, 0.34)';
    b.fillRect(px, ceilH + 2, 2, deckY - ceilH - 2);
    b.fillStyle = 'rgba(186, 230, 253, 0.06)';
    b.fillRect(px + 2, ceilH + 2, 1, deckY - ceilH - 2);
  }

  // 2. Horizontal steel overhead cable-tray ladder running the full Data Center ceiling
  const trayY = ceilH + 11;
  b.fillStyle = '#0B1218';
  b.fillRect(shaftW + 6, trayY - 1, vw - shaftW - 58, 9);
  b.fillStyle = '#2A3945';
  b.fillRect(shaftW + 6, trayY, vw - shaftW - 58, 7);
  b.fillStyle = '#64748B';
  b.fillRect(shaftW + 6, trayY, vw - shaftW - 58, 2);
  // Ladder rungs
  for (let rx = shaftW + 14; rx < vw - 58; rx += 16) {
    b.fillStyle = '#151E26';
    b.fillRect(rx, trayY + 2, 4, 4);
  }
  // Color-coded fiber trunks seated in the tray
  b.fillStyle = unlocked ? cableA : '#334155';
  b.fillRect(shaftW + 8, trayY + 3, vw - shaftW - 62, 1);
  b.fillStyle = unlocked ? cableB : '#475569';
  b.fillRect(shaftW + 8, trayY + 5, vw - shaftW - 62, 1);

  // Suspension threaded rods from ceiling beam to tray
  for (let sx = shaftW + 46; sx < vw - 64; sx += 92) {
    b.fillStyle = '#475569';
    b.fillRect(sx, ceilH, 2, trayY - ceilH);
    b.fillStyle = '#CBD5E1';
    b.fillRect(sx, ceilH + 1, 1, trayY - ceilH - 1);
  }

  // 3. Cold-aisle containment glass upper transom strip (subtle industrial tint)
  if (unlocked) {
    const aisleGrad = b.createLinearGradient(0, trayY + 8, 0, deckY - 10);
    aisleGrad.addColorStop(0, variant === 'cryo' ? 'rgba(125,211,252,0.08)' : 'rgba(52,211,153,0.07)');
    aisleGrad.addColorStop(1, 'rgba(15,23,42,0)');
    b.fillStyle = aisleGrad;
    b.fillRect(shaftW + 18, trayY + 8, vw - shaftW - 84, deckY - trayY - 18);
  }

  // 4. Wall-mounted Environmental Monitor / Wall Switch Panel between pillar bays
  const mx = 532;
  const my = ceilH + 34;
  b.fillStyle = '#0B1218';
  b.fillRect(mx - 1, my - 1, 24, 18);
  b.fillStyle = '#334155';
  b.fillRect(mx, my, 22, 16);
  b.fillStyle = '#091117';
  b.fillRect(mx + 2, my + 2, 18, 12);
  if (unlocked) {
    b.fillStyle = accent;
    b.fillRect(mx + 4, my + 4, 8, 2);
    b.fillStyle = '#E2E8F0';
    b.fillRect(mx + 4, my + 8, 12, 1);
    b.fillRect(mx + 4, my + 11, 7, 1);
    b.fillStyle = '#FACC15';
    b.fillRect(mx + 15, my + 4, 3, 2);
  }

  // 5. Recessed cold-aisle floor cooling grates underneath the server zone
  for (let gx = 60; gx <= 480; gx += 124) {
    b.fillStyle = '#0D171F';
    b.fillRect(gx - 2, deckY, 68, 5);
    b.fillStyle = unlocked ? '#1E3A3D' : '#263038';
    b.fillRect(gx, deckY + 1, 64, 3);
    for (let sx = gx + 3; sx < gx + 61; sx += 5) {
      b.fillStyle = unlocked ? accent : '#475569';
      b.fillRect(sx, deckY + 2, 2, 1);
    }
  }

  // 6. Side containment glass divider mullions & horizontal manifold valves
  const pipeY = ceilH + 26;
  if (variant === 'immersion' || variant === 'cryo') {
    b.fillStyle = '#0B1218';
    b.fillRect(shaftW + 12, pipeY - 1, vw - shaftW - 64, 5);
    b.fillStyle = variant === 'cryo' ? '#7DD3FC' : '#3B82F6';
    b.fillRect(shaftW + 12, pipeY, vw - shaftW - 64, 3);
    b.fillStyle = '#E0F2FE';
    b.fillRect(shaftW + 12, pipeY, vw - shaftW - 64, 1);
  }
  for (const vx of [shaftW + 18, vw - 60]) {
    b.fillStyle = '#1E293B';
    b.fillRect(vx, ceilH + 10, 4, deckY - ceilH - 12);
    b.fillStyle = unlocked ? accent : '#475569';
    b.fillRect(vx + 1, ceilH + 18, 2, 6);
  }
}

/**
 * Sleek flush-mounted Data Center cold-aisle ceiling LED fixture replacing rustic lanterns.
 */
export function drawCeilingLedStrip(
  b: CanvasRenderingContext2D,
  x: number,
  trayBottomY: number,
  variant: ServerVisualVariant,
  isLit: boolean
) {
  const glowRgb =
    variant === 'immersion'
      ? '96, 165, 250'
      : variant === 'cryo'
      ? '125, 211, 252'
      : variant === 'subsea'
      ? '45, 212, 191'
      : '52, 211, 153';

  // Downward cool LED cone washing softly over the racks & aisle
  if (isLit) {
    const grad = b.createLinearGradient(x, trayBottomY + 2, x, trayBottomY + 62);
    grad.addColorStop(0, `rgba(${glowRgb}, 0.24)`);
    grad.addColorStop(0.55, `rgba(${glowRgb}, 0.08)`);
    grad.addColorStop(1, `rgba(${glowRgb}, 0)`);
    b.fillStyle = grad;
    b.beginPath();
    b.moveTo(x - 22, trayBottomY + 2);
    b.lineTo(x + 22, trayBottomY + 2);
    b.lineTo(x + 48, trayBottomY + 62);
    b.lineTo(x - 48, trayBottomY + 62);
    b.closePath();
    b.fill();
  }

  // Housing bracket & crisp luminous diffuser bar
  b.fillStyle = '#0F172A';
  b.fillRect(x - 24, trayBottomY - 1, 48, 5);
  b.fillStyle = '#475569';
  b.fillRect(x - 23, trayBottomY, 46, 2);
  b.fillStyle = isLit ? (variant === 'bunker' ? '#A7F3D0' : '#E0F2FE') : '#334155';
  b.fillRect(x - 20, trayBottomY + 2, 40, 2);
  if (isLit) {
    b.fillStyle = '#FFFFFF';
    b.fillRect(x - 16, trayBottomY + 2, 32, 1);
  }
}

/**
 * Cohesive high-tech UPS battery backup stack & pressurized coolant cylinder for Data Center bays
 * (replaces rustic wooden/oil barrels beside the hopper chute).
 */
export function drawDataCenterProps(
  b: CanvasRenderingContext2D,
  x: number,
  deckY: number,
  variant: ServerVisualVariant,
  unlocked: boolean
) {
  const accent =
    variant === 'immersion'
      ? '#60A5FA'
      : variant === 'cryo'
      ? '#7DD3FC'
      : variant === 'subsea'
      ? '#2DD4BF'
      : '#34D399';

  // Left: Compact pressurized cryo/coolant cylinder tank
  if (unlocked) {
    const cx = x - 24;
    const cy = deckY - 30;
    b.fillStyle = 'rgba(0,0,0,0.4)';
    b.fillRect(cx + 1, deckY - 3, 18, 4);
    b.fillStyle = '#0B1218';
    b.fillRect(cx, cy + 2, 16, 26);
    b.fillRect(cx + 2, cy, 12, 3);
    b.fillStyle = '#334155';
    b.fillRect(cx + 1, cy + 3, 14, 24);
    b.fillStyle = '#94A3B8';
    b.fillRect(cx + 3, cy + 3, 3, 24);
    // Painted pressure band + gauge dial
    b.fillStyle = variant === 'cryo' ? '#38BDF8' : accent;
    b.fillRect(cx + 1, cy + 12, 14, 3);
    b.fillStyle = '#E2E8F0';
    b.fillRect(cx + 5, cy + 1, 6, 3);
    b.fillStyle = '#FACC15';
    b.fillRect(cx + 7, cy + 2, 2, 1);
    b.fillStyle = '#0F172A';
    b.fillRect(cx + 2, cy + 25, 12, 3);
  }

  // Right: Stacked UPS battery backup tower with amber/emerald LEDs
  const ux = x;
  const uy = deckY - 28;
  b.fillStyle = 'rgba(0,0,0,0.42)';
  b.fillRect(ux + 2, deckY - 3, 24, 4);
  b.fillStyle = '#0B1016';
  b.fillRect(ux - 1, uy - 1, 24, 28);
  b.fillStyle = '#1E293B';
  b.fillRect(ux, uy, 22, 26);
  b.fillStyle = '#64748B';
  b.fillRect(ux, uy, 22, 2);
  // 3 modular battery packs
  for (let i = 0; i < 3; i++) {
    const py = uy + 4 + i * 7;
    b.fillStyle = '#0F172A';
    b.fillRect(ux + 2, py, 18, 5);
    b.fillStyle = '#334155';
    b.fillRect(ux + 3, py + 1, 10, 3);
    b.fillStyle = unlocked ? (i === 0 ? '#4ADE80' : accent) : '#475569';
    b.fillRect(ux + 15, py + 1, 3, 2);
  }
}

/**
 * Renders a tall, high-craft 16-bit Data Center server cabinet (64x60 footprint)
 * with smoked-glass door sheen, overhead draped fiber bundles, live OLED waveform,
 * spinning top exhaust fans, cold-aisle floor bounce glow, and 4 floor-specific variants.
 */
export function drawServerRack(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  r: number,
  t: number,
  floor: FloorDefinition,
  active: boolean,
  boosted: boolean,
  ceilH: number,
  deckY: number
) {
  const variant = getServerVisualVariant(floor.id);
  const w = 64;
  const h = 58;
  const topY = ry - 15; // Taller cabinet raised slightly so blades clear moving conveyor coins
  const trayBottom = ceilH + 18;

  const accent =
    boosted && active
      ? '#FDE047'
      : variant === 'immersion'
      ? '#60A5FA'
      : variant === 'cryo'
      ? '#7DD3FC'
      : variant === 'subsea'
      ? '#2DD4BF'
      : floor.palette.accent || '#34D399';
  const secondaryLed = variant === 'immersion' ? '#A5F3FC' : variant === 'cryo' ? '#E0F2FE' : '#38BDF8';
  const glowRgb =
    boosted && active
      ? '253, 224, 71'
      : variant === 'immersion'
      ? '96, 165, 250'
      : variant === 'cryo'
      ? '125, 211, 252'
      : variant === 'subsea'
      ? '45, 212, 191'
      : '52, 211, 153';

  // 1. Rear ambient LED wash radiating onto the bunker wall behind each cabinet
  if (active) {
    const wash = ctx.createRadialGradient(rx + w * 0.5, topY + 30, 8, rx + w * 0.5, topY + 32, 54);
    wash.addColorStop(0, `rgba(${glowRgb}, ${boosted ? 0.24 : 0.16})`);
    wash.addColorStop(1, `rgba(${glowRgb}, 0)`);
    ctx.fillStyle = wash;
    ctx.fillRect(rx - 22, topY - 10, w + 44, h + 24);
  }

  // 2. Overhead power bus & draped dual fiber bundles rising to the cable tray
  // Left dark power conduit
  ctx.fillStyle = '#0D141C';
  ctx.fillRect(rx + 12, trayBottom, 6, topY - trayBottom);
  ctx.fillStyle = '#475569';
  ctx.fillRect(rx + 13, trayBottom, 4, topY - trayBottom);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(rx + 14, trayBottom, 1, topY - trayBottom);
  // Right steel cooling riser pipe
  ctx.fillStyle = '#0D141C';
  ctx.fillRect(rx + 46, trayBottom, 7, topY - trayBottom);
  ctx.fillStyle = variant === 'cryo' ? '#7DD3FC' : '#3E5A64';
  ctx.fillRect(rx + 47, trayBottom, 5, topY - trayBottom);
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(rx + 48, trayBottom, 1, topY - trayBottom);
  // Thin glowing center fiber optic patch drop
  ctx.fillStyle = '#0B1218';
  ctx.fillRect(rx + 29, trayBottom, 6, topY - trayBottom);
  ctx.fillStyle = active ? accent : '#334155';
  ctx.fillRect(rx + 30, trayBottom, 2, topY - trayBottom);
  ctx.fillStyle = active ? secondaryLed : '#475569';
  ctx.fillRect(rx + 33, trayBottom, 1, topY - trayBottom);

  // Subtle flowing data packet pulse racing down the fiber optic cable!
  if (active) {
    const segLen = Math.max(4, topY - trayBottom);
    const packetY = trayBottom + (Math.floor(t * (boosted ? 48 : 26) + r * 9) % segLen);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(rx + 30, packetY, 2, 3);
  }

  // 3. Soft wall & deck contact shadow + cold-aisle floor bounce glow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(rx + 5, topY + 4, w + 1, h - 2);
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillRect(rx - 3, deckY - 12, w + 6, 5);
  if (active) {
    ctx.fillStyle = `rgba(${glowRgb}, ${boosted ? 0.34 : 0.22})`;
    ctx.fillRect(rx + 4, deckY - 10, w - 8, 3);
  }

  // 4. Outer chassis silhouette (precision rack-mount steel cabinet)
  ctx.fillStyle = '#0B1016';
  ctx.fillRect(rx - 2, topY - 2, w + 4, h + 4);
  // Brushed dark-slate frame
  ctx.fillStyle = '#25313D';
  ctx.fillRect(rx, topY, w, h);
  // Top chamfered steel crown with beveled highlight
  ctx.fillStyle = '#64748B';
  ctx.fillRect(rx, topY, w, 5);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(rx + 2, topY + 1, 34, 2);
  ctx.fillStyle = '#18222C';
  ctx.fillRect(rx + w - 4, topY + 5, 4, h - 5);

  // Dual spinning top exhaust fans inside the crown hood
  const fanSpin = active ? Math.floor(t * (boosted ? 18 : 10) + r) % 2 : 0;
  for (const fx of [rx + 18, rx + 36]) {
    ctx.fillStyle = '#0A0F14';
    ctx.fillRect(fx, topY + 1, 10, 4);
    ctx.fillStyle = active ? (fanSpin ? '#94A3B8' : accent) : '#334155';
    ctx.fillRect(fx + (fanSpin ? 1 : 4), topY + 2, 4, 2);
  }

  // Side accent LED light bars framing the cabinet door (signature modern data center look!)
  ctx.fillStyle = active ? accent : '#334155';
  ctx.fillRect(rx + 2, topY + 7, 2, h - 12);
  ctx.fillRect(rx + w - 4, topY + 7, 2, h - 12);
  if (active) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(rx + 2, topY + 7, 1, 8);
  }

  // Recessed interior bay cavity
  ctx.fillStyle = '#080D12';
  ctx.fillRect(rx + 6, topY + 7, w - 12, h - 12);

  // 5. Variant-specific interior server hardware
  if (variant === 'immersion') {
    // High-Tech Lab: Illuminated dielectric fluid immersion vat with rising micro-bubbles
    const liqGrad = ctx.createLinearGradient(0, topY + 10, 0, topY + h - 8);
    liqGrad.addColorStop(0, active ? '#0C4A6E' : '#1E293B');
    liqGrad.addColorStop(1, active ? '#082F49' : '#0F172A');
    ctx.fillStyle = liqGrad;
    ctx.fillRect(rx + 8, topY + 10, w - 16, h - 18);

    // Submerged blade cassettes inside the fluid
    for (let bi = 0; bi < 5; bi++) {
      const bx = rx + 11 + bi * 9;
      ctx.fillStyle = '#334155';
      ctx.fillRect(bx, topY + 16, 6, 30);
      ctx.fillStyle = active ? accent : '#475569';
      ctx.fillRect(bx + 2, topY + 20, 2, 22);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(bx, topY + 14, 6, 2);
    }

    // Rising pixel coolant bubbles
    if (active) {
      for (let bu = 0; bu < 7; bu++) {
        const bpx = rx + 10 + ((bu * 13 + r * 7) % (w - 22));
        const bpy = topY + 46 - (Math.floor(t * (14 + (bu % 3) * 5) + bu * 9) % 34);
        ctx.fillStyle = bu % 2 === 0 ? '#E0F2FE' : '#7DD3FC';
        ctx.fillRect(bpx, bpy, 2, 2);
      }
    }
    // Fluid top meniscus line
    ctx.fillStyle = active ? '#BAE6FD' : '#475569';
    ctx.fillRect(rx + 8, topY + 12, w - 16, 1);
  } else {
    // Classic Data Center / Cryo / Subsea: Top OLED telemetry header + 6 stacked blade units!
    // Top OLED mini-monitor (showing animated green/cyan hash waveform)
    ctx.fillStyle = '#031312';
    ctx.fillRect(rx + 8, topY + 9, 28, 9);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(rx + 38, topY + 9, 18, 9);
    // Small rack label tag + power key
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(rx + 40, topY + 11, 10, 2);
    ctx.fillStyle = active ? '#4ADE80' : '#64748B';
    ctx.fillRect(rx + 52, topY + 11, 2, 4);
    ctx.fillStyle = active ? accent : '#475569';
    ctx.fillRect(rx + 40, topY + 15, 7, 1);

    if (active) {
      // Animated pixel waveform bars inside the OLED screen
      for (let col = 0; col < 11; col++) {
        const wave = Math.sin(t * (boosted ? 12 : 6) + col * 0.9 + r * 1.4);
        const barH = Math.max(1, Math.min(6, Math.round((wave + 1) * 3)));
        ctx.fillStyle = col > 7 ? '#FFFFFF' : accent;
        ctx.fillRect(rx + 10 + col * 2, topY + 17 - barH, 1, barH);
      }
    }

    // 5 crisp horizontal 1U/2U server blade shelves with drive bays, vents & cascading LEDs
    for (let row = 0; row < 5; row++) {
      const sy = topY + 20 + row * 7;
      // Blade aluminum faceplate
      ctx.fillStyle = '#1F2D3A';
      ctx.fillRect(rx + 8, sy, w - 16, 6);
      ctx.fillStyle = '#3B4F63';
      ctx.fillRect(rx + 8, sy, w - 16, 1);
      // Rack ear latch bolts
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(rx + 9, sy + 2, 1, 2);
      ctx.fillRect(rx + w - 10, sy + 2, 1, 2);

      if (variant === 'subsea' && row === 2) {
        // Pressurized circular brass-rimmed subsea hatch/window across middle bay
        ctx.fillStyle = '#0F766E';
        ctx.fillRect(rx + 22, sy - 1, 20, 8);
        ctx.fillStyle = '#99F6E4';
        ctx.fillRect(rx + 24, sy + 1, 16, 4);
        ctx.fillStyle = '#14B8A6';
        ctx.fillRect(rx + 26, sy + 2, 12, 2);
      } else {
        // Left: slotted airflow grille / drive caddies
        for (let slot = 0; slot < 4; slot++) {
          ctx.fillStyle = '#0B1218';
          ctx.fillRect(rx + 12 + slot * 7, sy + 2, 5, 3);
          ctx.fillStyle = '#334155';
          ctx.fillRect(rx + 12 + slot * 7, sy + 2, 2, 1);
        }
        // Right: cascading synchronized activity LEDs
        for (let led = 0; led < 4; led++) {
          const phase = Math.sin(t * (boosted ? 14 : 7) + row * 1.15 + led * 0.9 + r * 1.6);
          const isHot = phase > 0.65;
          const isOn = active && phase > -0.25;
          ctx.fillStyle = isOn ? (isHot ? '#FFFFFF' : led === 3 ? secondaryLed : accent) : '#131D26';
          ctx.fillRect(rx + 42 + led * 3, sy + 2, 2, 2);
        }
      }
    }

    // Subtle frosted ice rim & mist band on Cryo Arctic Vault racks
    if (variant === 'cryo') {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.36)';
      ctx.fillRect(rx + 6, topY + 7, 10, 2);
      ctx.fillRect(rx + w - 18, topY + 7, 12, 2);
      ctx.fillRect(rx + 6, topY + h - 8, w - 12, 2);
    }
  }

  // 6. Smoked tempered-glass front door reflection sheen (diagonal specular streak!)
  ctx.fillStyle = 'rgba(224, 242, 254, 0.08)';
  ctx.beginPath();
  ctx.moveTo(rx + 8, topY + 7);
  ctx.lineTo(rx + 22, topY + 7);
  ctx.lineTo(rx + 10, topY + h - 7);
  ctx.lineTo(rx + 6, topY + h - 7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(rx + 15, topY + 7, 2, h - 14);

  // 7. Sturdy floor leveling plinth & small rack index LED plate
  ctx.fillStyle = '#151E27';
  ctx.fillRect(rx - 1, topY + h - 4, w + 2, 4);
  ctx.fillStyle = '#475569';
  ctx.fillRect(rx + 2, topY + h - 3, w - 4, 1);
  // Corner rivets
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(rx + 2, topY + 3, 2, 2);
  ctx.fillRect(rx + w - 4, topY + 3, 2, 2);
}

/**
 * Distinct heavy-duty industrial ASIC hash tower so ASIC bays look clearly separate
 * from sleek Data Center server cabinets.
 */
export function drawAsicUnit(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  r: number,
  t: number,
  floor: FloorDefinition,
  active: boolean,
  boosted: boolean,
  ceilH: number,
  deckY: number
) {
  // Grounded shadows
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(rx + 4, ry + 2, 58, 48);
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(rx - 2, deckY - 12, 62, 5);

  // Overhead heat exhaust duct + copper busbar
  ctx.fillStyle = '#1E150C';
  ctx.fillRect(rx + 22, ceilH, 12, ry - ceilH);
  ctx.fillStyle = '#B45309';
  ctx.fillRect(rx + 24, ceilH, 8, ry - ceilH);
  ctx.fillStyle = '#FCD34D';
  ctx.fillRect(rx + 25, ceilH, 2, ry - ceilH);

  // Heavy ribbed aluminum enclosure
  ctx.fillStyle = '#121820';
  ctx.fillRect(rx - 2, ry - 2, 60, 50);
  ctx.fillStyle = '#334155';
  ctx.fillRect(rx, ry, 56, 46);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(rx, ry, 56, 4);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(rx + 2, ry + 5, 52, 2);

  // 4 thick vertical hash blades + industrial fan intake cowl
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(rx + 5, ry + 10, 46, 30);
  for (let col = 0; col < 4; col++) {
    const bx = rx + 7 + col * 11;
    ctx.fillStyle = '#273444';
    ctx.fillRect(bx, ry + 12, 9, 26);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(bx, ry + 12, 1, 26);
    // Copper fin lines
    for (let fy = 0; fy < 4; fy++) {
      const lit = active && Math.sin(t * (boosted ? 12 : 7) + col * 1.8 + fy + r) > -0.15;
      ctx.fillStyle = lit ? (boosted ? '#FDE047' : floor.palette.accent) : '#17202A';
      ctx.fillRect(bx + 2, ry + 14 + fy * 6, 5, 3);
    }
  }
}

/**
 * Draws a richly articulated 16-bit NPC sprite driven by `NpcAgent` state:
 * - 4-frame distance-synced stride with depth-shaded back leg/arm & moving boots
 * - Subtle stride bob, idle breathing, natural eye blink, and joyful tap-cheer hop
 * - 4 distinct role silhouettes: miner, tech (Data Center Engineer), quantum, supervisor
 * - Dynamic inspection prop: holographic diagnostic scan beam on server racks, pickaxe, or tablet
 */
export function drawUpgradedNpc(
  ctx: CanvasRenderingContext2D,
  agent: NpcAgent,
  groundY: number,
  archetype: NpcArchetype,
  accentColor: string,
  t: number
) {
  const dir = agent.dir;
  const frame = getNpcWalkFrame(agent);
  const walking = agent.activity === 'walk';
  const inspecting = agent.activity === 'inspect';
  const cheering = agent.activity === 'cheer';

  // Smooth vertical stride bob + cheer hop offset (always snapped to integer pixel grid)
  const strideBob = walking ? (frame === 1 || frame === 3 ? -2 : 0) : Math.round(Math.sin(agent.idleTime * 3.2) * 0.6);
  const cheerHop = cheering ? -Math.round(Math.sin(agent.hopPhase * Math.PI) * 9) : 0;
  const mx = Math.round(agent.x);
  const my = Math.round(groundY + strideBob + cheerHop);
  const shadowScale = cheering ? Math.max(0.55, 1 - Math.sin(agent.hopPhase * Math.PI) * 0.35) : walking && frame % 2 === 1 ? 0.9 : 1;

  // Color kit per NPC archetype
  const palette =
    archetype === 'tech'
      ? {
          suit: '#1E3A5F',
          suitLight: '#2E5B88',
          vest: '#0F172A',
          stripe: '#34D399',
          pants: '#1E293B',
          boots: '#0F172A',
          skin: '#F0C09B',
          hat: '#E2E8F0',
          hatHi: '#FFFFFF',
          visor: '#38BDF8',
          glowRgb: '52, 211, 153',
          hair: '#3B2818',
          pack: '#334155',
        }
      : archetype === 'quantum'
      ? {
          suit: '#CBD5E1',
          suitLight: '#F8FAFC',
          vest: '#0E7490',
          stripe: '#67E8F9',
          pants: '#94A3B8',
          boots: '#1E293B',
          skin: '#EBC3A6',
          hat: '#F1F5F9',
          hatHi: '#FFFFFF',
          visor: '#22D3EE',
          glowRgb: '56, 189, 248',
          hair: '#1E293B',
          pack: '#0284C7',
        }
      : archetype === 'supervisor'
      ? {
          suit: '#334155',
          suitLight: '#475569',
          vest: '#F59E0B',
          stripe: '#FEF08A',
          pants: '#1E293B',
          boots: '#1C140D',
          skin: '#D69E73',
          hat: '#FFFFFF',
          hatHi: '#FFFBEB',
          visor: '#FBBF24',
          glowRgb: '251, 191, 36',
          hair: '#1C1917',
          pack: '#475569',
        }
      : {
          suit: '#C2410C',
          suitLight: '#F97316',
          vest: '#EA580C',
          stripe: '#FEF08A',
          pants: '#1D4ED8',
          boots: '#291D14',
          skin: '#F2C19B',
          hat: '#FACC15',
          hatHi: '#FEF9C3',
          visor: '#FEF9C3',
          glowRgb: '255, 244, 180',
          hair: '#4A2B16',
          pack: '#78350F',
        };

  // 1. Soft elliptical grounded contact shadow (narrows subtly mid-stride/hop)
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  const shW = Math.round(20 * shadowScale);
  ctx.fillRect(mx - Math.round(shW / 2) + 8, groundY - 2, shW, 4);

  // 2. Headlamp cone (miner) OR holographic diagnostic rack-scan beam (tech/quantum inspecting!)
  if (archetype === 'miner') {
    const beamGrad = ctx.createLinearGradient(
      dir > 0 ? mx + 14 : mx + 2,
      my - 32,
      dir > 0 ? mx + 64 : mx - 48,
      my - 20
    );
    beamGrad.addColorStop(0, 'rgba(255, 248, 190, 0.30)');
    beamGrad.addColorStop(1, 'rgba(255, 248, 190, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(dir > 0 ? mx + 14 : mx + 2, my - 34);
    ctx.lineTo(dir > 0 ? mx + 64 : mx - 48, my - 44);
    ctx.lineTo(dir > 0 ? mx + 64 : mx - 48, my - 10);
    ctx.lineTo(dir > 0 ? mx + 14 : mx + 2, my - 29);
    ctx.closePath();
    ctx.fill();
  } else if (inspecting) {
    // Angled holographic diagnostic scan fan projecting forward toward the rack (keeps face crisp!)
    const pulse = 0.22 + Math.sin(t * 9 + agent.id) * 0.08;
    const beamStartX = dir > 0 ? mx + 17 : mx - 1;
    const beamEndFar = dir > 0 ? mx + 44 : mx - 28;
    const beamEndNear = dir > 0 ? mx + 22 : mx - 6;
    const scanGrad = ctx.createLinearGradient(beamStartX, my - 20, beamEndFar, my - 46);
    scanGrad.addColorStop(0, `rgba(${palette.glowRgb}, ${pulse + 0.14})`);
    scanGrad.addColorStop(1, `rgba(${palette.glowRgb}, 0)`);
    ctx.fillStyle = scanGrad;
    ctx.beginPath();
    ctx.moveTo(beamStartX, my - 19);
    ctx.lineTo(beamEndFar, my - 48);
    ctx.lineTo(beamEndNear, my - 50);
    ctx.closePath();
    ctx.fill();

    // Floating crisp status reticle pip above the NPC while checking diagnostics
    const floatY = my - 48 - Math.round(Math.sin(t * 6 + agent.id) * 1.5);
    ctx.fillStyle = '#0A1219';
    ctx.fillRect(mx + 2, floatY - 1, 12, 7);
    ctx.fillStyle = archetype === 'supervisor' ? '#FBBF24' : accentColor;
    ctx.fillRect(mx + 3, floatY, 10, 5);
    // Distinct mini glyph: checkmark bar for Supervisor, waveform dot pair for Tech
    ctx.fillStyle = '#0B1218';
    if (archetype === 'supervisor') {
      ctx.fillRect(mx + 5, floatY + 2, 2, 2);
      ctx.fillRect(mx + 7, floatY + 3, 2, 1);
      ctx.fillRect(mx + 9, floatY + 1, 2, 2);
    } else {
      ctx.fillRect(mx + 5, floatY + 2, 2, 1);
      ctx.fillRect(mx + 8, floatY + 1, 3, 3);
    }
  }

  // Leg swing offsets for crisp 4-frame stride (0=pass, 1=open A, 2=pass, 3=open B)
  const strideA = walking ? (frame === 1 ? 4 : frame === 3 ? -3 : 0) : 0;
  const strideB = walking ? (frame === 1 ? -3 : frame === 3 ? 4 : 0) : 0;
  const backLegX = mx + 5 + strideB;
  const frontLegX = mx + 7 + strideA;

  // 3. Utility backpack / coiled fiber pack on NPC's back
  const packX = dir > 0 ? mx - 3 : mx + 14;
  ctx.fillStyle = '#0F1115';
  ctx.fillRect(packX - 1, my - 24, 6, 13);
  ctx.fillStyle = palette.pack;
  ctx.fillRect(packX, my - 23, 4, 11);
  ctx.fillStyle = palette.stripe;
  ctx.fillRect(packX + 1, my - 21, 2, 4);

  // 4. Back arm (swings opposite front leg for natural gait!)
  const backArmSwing = walking ? -strideA : cheering ? -6 : 0;
  const backArmX = (dir > 0 ? mx + 2 : mx + 11) + Math.round(backArmSwing * 0.5);
  const backArmY = cheering ? my - 29 : my - 22;
  ctx.fillStyle = '#0F1115';
  ctx.fillRect(backArmX - 1, backArmY - 1, 5, 11);
  ctx.fillStyle = palette.suit;
  ctx.fillRect(backArmX, backArmY, 3, 8);
  ctx.fillStyle = palette.skin;
  ctx.fillRect(backArmX, backArmY + 7, 3, 2);

  // 5. Back leg (slightly darker for 16-bit depth separation)
  ctx.fillStyle = '#0E0D0C';
  ctx.fillRect(backLegX - 1, my - 11, 6, 11);
  ctx.fillStyle = '#152238';
  ctx.fillRect(backLegX, my - 11, 4, 7);
  ctx.fillStyle = palette.boots;
  ctx.fillRect(backLegX, my - 4, 5, 4);

  // 6. Front leg & highlight steel-toe boot
  ctx.fillStyle = '#0E0D0C';
  ctx.fillRect(frontLegX - 1, my - 11, 6, 11);
  ctx.fillStyle = palette.pants;
  ctx.fillRect(frontLegX, my - 11, 4, 7);
  ctx.fillStyle = palette.boots;
  ctx.fillRect(frontLegX - (dir < 0 ? 1 : 0), my - 4, 5, 4);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(frontLegX + (dir > 0 ? 3 : 0), my - 3, 2, 1);

  // 7. Torso (layered jacket / vest + reflective safety stripe + belt + badge)
  ctx.fillStyle = '#0E0D0C';
  ctx.fillRect(mx + 1, my - 25, 14, 15);
  ctx.fillStyle = palette.suitLight;
  ctx.fillRect(mx + 2, my - 24, 12, 13);
  // Dark side shading for crisp cylindrical volume
  ctx.fillStyle = palette.suit;
  ctx.fillRect(dir > 0 ? mx + 2 : mx + 10, my - 24, 4, 13);
  // Center chest stripe / safety harness
  ctx.fillStyle = palette.stripe;
  ctx.fillRect(mx + 2, my - 16, 12, 2);
  if (archetype === 'tech' || archetype === 'supervisor') {
    // Glowing chest ID badge
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(dir > 0 ? mx + 9 : mx + 4, my - 22, 3, 4);
    ctx.fillStyle = archetype === 'supervisor' ? '#F59E0B' : '#34D399';
    ctx.fillRect(dir > 0 ? mx + 10 : mx + 4, my - 21, 2, 1);
  } else {
    // Overalls center clasp / zipper
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(mx + 7, my - 23, 2, 9);
  }
  // Leather/nylon utility tool belt with brass buckle
  ctx.fillStyle = '#1C140D';
  ctx.fillRect(mx + 2, my - 12, 12, 2);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(dir > 0 ? mx + 8 : mx + 5, my - 12, 3, 2);

  // 8. Head, hair/neck, expressive blinking eyes & smile
  ctx.fillStyle = '#0E0D0C';
  ctx.fillRect(mx + 2, my - 35, 12, 11);
  ctx.fillStyle = palette.skin;
  ctx.fillRect(mx + 3, my - 34, 10, 9);
  // Hair tuft peeking out at back of helmet
  ctx.fillStyle = palette.hair;
  ctx.fillRect(dir > 0 ? mx + 3 : mx + 11, my - 33, 2, 5);
  // Eyes with natural blink
  const eyeX = dir > 0 ? mx + 9 : mx + 5;
  const eyeOpen = getNpcBlinkOpen(agent);
  ctx.fillStyle = '#18100A';
  if (eyeOpen) {
    ctx.fillRect(eyeX, my - 31, 2, 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(eyeX + (dir > 0 ? 1 : 0), my - 31, 1, 1);
  } else {
    ctx.fillRect(eyeX, my - 30, 2, 1);
  }
  // Subtle warm cheek/smile pixel
  ctx.fillStyle = '#D98E6F';
  ctx.fillRect(dir > 0 ? mx + 7 : mx + 7, my - 29, 2, 1);

  // 9. Role-specific Helmet / Tech Headset / Curved Visor
  ctx.fillStyle = '#0E0D0C';
  ctx.fillRect(mx, my - 39, 16, 6);
  ctx.fillStyle = palette.hat;
  ctx.fillRect(mx + 1, my - 38, 14, 4);
  ctx.fillStyle = palette.hatHi;
  ctx.fillRect(mx + 2, my - 38, 6, 2);
  // Brim facing forward
  ctx.fillStyle = '#0E0D0C';
  ctx.fillRect(dir > 0 ? mx + 14 : mx - 1, my - 35, 3, 2);
  ctx.fillStyle = palette.hat;
  ctx.fillRect(dir > 0 ? mx + 13 : mx, my - 35, 3, 1);

  if (archetype === 'tech' || archetype === 'quantum') {
    // Sleek glowing AR visor glass strip + dark bezel + side comms mic
    ctx.fillStyle = '#0B1218';
    ctx.fillRect(dir > 0 ? mx + 7 : mx + 3, my - 35, 7, 5);
    ctx.fillStyle = palette.visor;
    ctx.fillRect(dir > 0 ? mx + 8 : mx + 4, my - 34, 5, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(dir > 0 ? mx + 10 : mx + 4, my - 34, 2, 1);
    ctx.fillStyle = '#475569';
    ctx.fillRect(dir > 0 ? mx + 4 : mx + 11, my - 32, 2, 4);
  } else if (archetype === 'supervisor') {
    // Golden badge emblem + comms ear-boom headset
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(dir > 0 ? mx + 11 : mx + 2, my - 38, 3, 2);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(dir > 0 ? mx + 4 : mx + 11, my - 33, 2, 5);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(dir > 0 ? mx + 6 : mx + 8, my - 29, 3, 1);
  } else {
    // Classic headlamp lens
    ctx.fillStyle = palette.visor;
    ctx.fillRect(dir > 0 ? mx + 12 : mx + 1, my - 37, 3, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(dir > 0 ? mx + 13 : mx + 1, my - 37, 1, 1);
  }

  // 10. Front arm holding role tool (Tablet Scanner / Clipboard / Steel Pickaxe)
  const frontArmSwing = walking ? strideA : cheering ? -6 : inspecting ? 3 : 0;
  const handX = (dir > 0 ? mx + 11 : mx + 2) + Math.round(frontArmSwing * 0.4);
  const handY = cheering ? my - 29 : inspecting ? my - 23 : my - 21;
  const armTopY = cheering ? handY : my - 22;
  ctx.fillStyle = '#0E0D0C';
  ctx.fillRect(handX - 1, armTopY - 1, 5, 10);
  ctx.fillStyle = palette.suitLight;
  ctx.fillRect(handX, armTopY, 3, 7);
  // Glove
  ctx.fillStyle = archetype === 'miner' ? '#451A03' : '#0F172A';
  ctx.fillRect(handX, armTopY + 6, 3, 2);

  // Held Tool / Prop
  if (archetype === 'tech' || archetype === 'quantum') {
    // Glowing diagnostic tablet held forward!
    const tx = dir > 0 ? handX + 2 : handX - 6;
    const ty = inspecting ? handY - 1 : handY + 2;
    ctx.fillStyle = '#0B1218';
    ctx.fillRect(tx - 1, ty - 1, 8, 7);
    ctx.fillStyle = '#334155';
    ctx.fillRect(tx, ty, 6, 5);
    ctx.fillStyle = inspecting ? accentColor : '#38BDF8';
    ctx.fillRect(tx + 1, ty + 1, 4, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(tx + 1, ty + 1, 2, 1);
  } else if (archetype === 'supervisor') {
    // Golden clipboard
    const cx = dir > 0 ? handX + 2 : handX - 5;
    const cy = handY + 1;
    ctx.fillStyle = '#0E0D0C';
    ctx.fillRect(cx - 1, cy - 1, 7, 8);
    ctx.fillStyle = '#92400E';
    ctx.fillRect(cx, cy, 5, 6);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(cx + 1, cy + 1, 3, 4);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(cx + 1, cy, 3, 1);
  } else {
    // Articulated steel miner pickaxe!
    const px = dir > 0 ? handX + 2 : handX - 4;
    const py = inspecting ? handY - 6 + Math.round(Math.sin(t * 14) * 3) : handY - 2;
    ctx.fillStyle = '#0E0D0C';
    ctx.fillRect(px - 1, py, 4, 12);
    ctx.fillStyle = '#92400E';
    ctx.fillRect(px, py + 1, 2, 10);
    // Curved pickaxe steel head
    ctx.fillStyle = '#0E0D0C';
    ctx.fillRect(px - 5, py - 3, 12, 4);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(px - 4, py - 2, 10, 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px - 2, py - 2, 5, 1);
  }
}
