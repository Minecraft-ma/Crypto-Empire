import React, { useEffect, useRef } from 'react';
import { PIXEL_ART_ASSETS } from '../game/data';
import {
  createNpcAgent,
  stepNpcAgent,
  triggerNpcCheer,
  type NpcAgent,
} from '../game/npcBehavior';
import type { FloorDefinition } from '../game/types';
import {
  drawAsicUnit,
  drawCeilingLedStrip,
  drawDataCenterBackdropExtras,
  drawDataCenterProps,
  drawServerRack,
  drawUpgradedNpc,
  getNpcArchetypeForFloor,
  getServerVisualVariant,
} from './canvas/dataCenterSprites';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface MiningFloorCanvasProps {
  floor: FloorDefinition;
  unlocked: boolean;
  level: number;
  hasWorker: boolean;
  boostMultiplier: number;
  pulseCounter: number;
  onMineTap?: (clientX: number, clientY: number) => void;
}

type BiomeKind = 'earth' | 'stone' | 'tech' | 'magma' | 'crystal' | 'gilded';

// High-density 16-bit virtual pixel buffer (2x previous resolution = 4x crisper textures & sprites!)
const VW = 680;
const VH = 132;
const SHAFT_W = 28;
const CEIL_H = 10;
const DECK_Y = 104;
const POOL_SIZE = 44;
const ACTIVE_FRAME_MS = 1000 / 24;

// Shared image cache so all floors reuse the 6 biome textures instantly
const textureCache: Record<string, HTMLImageElement> = {};
function loadPixelTexture(src: string, onLoad: () => void): HTMLImageElement {
  const existing = textureCache[src];
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) return existing;
    existing.addEventListener('load', onLoad, { once: true });
    return existing;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.addEventListener('load', onLoad, { once: true });
  img.src = src;
  textureCache[src] = img;
  return img;
}

function getBiomeForFloor(floor: FloorDefinition): { kind: BiomeKind; src: string } {
  if (floor.id <= 3) return { kind: 'earth', src: PIXEL_ART_ASSETS.wallDirt };
  if (floor.id === 4 || floor.id === 5) return { kind: 'stone', src: PIXEL_ART_ASSETS.wallStone };
  if (floor.id === 8 || floor.id === 11 || floor.id === 15) {
    return { kind: 'magma', src: PIXEL_ART_ASSETS.wallMagma };
  }
  if (floor.id === 10 || floor.id >= 18) {
    return { kind: 'gilded', src: PIXEL_ART_ASSETS.wallGilded };
  }
  if (floor.id === 9 || floor.id === 14 || floor.id === 16 || floor.id === 17) {
    return { kind: 'crystal', src: PIXEL_ART_ASSETS.wallCrystal };
  }
  return { kind: 'tech', src: PIXEL_ART_ASSETS.wallTech };
}

interface BiomeColors {
  beamMain: string;
  beamTop: string;
  beamDark: string;
  postMain: string;
  postLight: string;
  postDark: string;
  deckTop: string;
  deckHi: string;
  deckUnder: string;
  deckStrata: string;
  rivet: string;
  lanternGlow: string;
  tintUnlocked: string;
  tintLocked: string;
  minerVest: string;
  minerHat: string;
}

const BIOME_PALETTES: Record<BiomeKind, BiomeColors> = {
  earth: {
    beamMain: '#6A4224',
    beamTop: '#A06D3E',
    beamDark: '#2E1A0C',
    postMain: '#6E4526',
    postLight: '#A87444',
    postDark: '#2B180A',
    deckTop: '#C99855',
    deckHi: '#F5D68E',
    deckUnder: '#7D4F27',
    deckStrata: '#573317',
    rivet: '#3C352E',
    lanternGlow: '255, 206, 110',
    tintUnlocked: 'rgba(42, 26, 12, 0.16)',
    tintLocked: 'rgba(22, 14, 8, 0.44)',
    minerVest: '#F97316',
    minerHat: '#FFE066',
  },
  stone: {
    beamMain: '#4E5863',
    beamTop: '#8190A0',
    beamDark: '#20262E',
    postMain: '#524234',
    postLight: '#856B52',
    postDark: '#241B14',
    deckTop: '#8F969E',
    deckHi: '#C8CFD6',
    deckUnder: '#4F545A',
    deckStrata: '#363A40',
    rivet: '#B88A4B',
    lanternGlow: '255, 212, 125',
    tintUnlocked: 'rgba(235, 242, 255, 0.03)',
    tintLocked: 'rgba(18, 20, 24, 0.44)',
    minerVest: '#EAB308',
    minerHat: '#FFF3B0',
  },
  tech: {
    beamMain: '#3B4D5E',
    beamTop: '#718EA8',
    beamDark: '#17202A',
    postMain: '#44586B',
    postLight: '#7D9AB5',
    postDark: '#1A242E',
    deckTop: '#6B7E91',
    deckHi: '#A8BDD1',
    deckUnder: '#36424E',
    deckStrata: '#212A33',
    rivet: '#D99B52',
    lanternGlow: '220, 244, 255',
    tintUnlocked: 'rgba(220, 238, 255, 0.03)',
    tintLocked: 'rgba(14, 20, 26, 0.46)',
    minerVest: '#0EA5E9',
    minerHat: '#F1F5F9',
  },
  magma: {
    beamMain: '#5C3F2F',
    beamTop: '#9A6C4B',
    beamDark: '#261710',
    postMain: '#634330',
    postLight: '#A8794F',
    postDark: '#28170D',
    deckTop: '#5E4B45',
    deckHi: '#9C7C6B',
    deckUnder: '#3B2824',
    deckStrata: '#FF7A24',
    rivet: '#D99A4E',
    lanternGlow: '255, 165, 80',
    tintUnlocked: 'rgba(255, 195, 140, 0.04)',
    tintLocked: 'rgba(24, 14, 12, 0.46)',
    minerVest: '#FB923C',
    minerHat: '#FFE29A',
  },
  crystal: {
    beamMain: '#284C5C',
    beamTop: '#5A9BB5',
    beamDark: '#10212A',
    postMain: '#2C5364',
    postLight: '#63AAC4',
    postDark: '#11242E',
    deckTop: '#4A7C8C',
    deckHi: '#8CD5EB',
    deckUnder: '#23404D',
    deckStrata: '#172A36',
    rivet: '#A5F3FC',
    lanternGlow: '125, 240, 255',
    tintUnlocked: 'rgba(180, 245, 255, 0.03)',
    tintLocked: 'rgba(10, 20, 28, 0.46)',
    minerVest: '#2DD4BF',
    minerHat: '#E0F2FE',
  },
  gilded: {
    beamMain: '#6E5020',
    beamTop: '#F0C454',
    beamDark: '#291C08',
    postMain: '#785722',
    postLight: '#F7D26B',
    postDark: '#2B1D08',
    deckTop: '#9B7530',
    deckHi: '#FFE58F',
    deckUnder: '#453219',
    deckStrata: '#2B1E0E',
    rivet: '#FFF3BD',
    lanternGlow: '255, 218, 120',
    tintUnlocked: 'rgba(255, 232, 160, 0.04)',
    tintLocked: 'rgba(20, 14, 8, 0.48)',
    minerVest: '#F59E0B',
    minerHat: '#FFFBEB',
  },
};

function drawPixelBarrel(b: CanvasRenderingContext2D, x: number, y: number, isMetal: boolean) {
  // Drop shadow
  b.fillStyle = 'rgba(0,0,0,0.38)';
  b.fillRect(x + 2, y + 22, 22, 4);

  // Outline
  b.fillStyle = '#18100A';
  b.fillRect(x - 1, y + 1, 24, 22);
  b.fillRect(x + 1, y - 1, 20, 26);

  if (isMetal) {
    // Riveted industrial steel drum
    b.fillStyle = '#475569';
    b.fillRect(x, y, 22, 24);
    b.fillStyle = '#64748B';
    b.fillRect(x + 2, y, 6, 24);
    b.fillStyle = '#94A3B8';
    b.fillRect(x + 3, y + 1, 2, 22);
    b.fillStyle = '#1E293B';
    b.fillRect(x + 16, y, 6, 24);
    // Steel ribs
    for (const ry of [3, 11, 19]) {
      b.fillStyle = '#F59E0B';
      b.fillRect(x, ry, 22, 3);
      b.fillStyle = '#FEF08A';
      b.fillRect(x + 2, ry, 5, 1);
    }
  } else {
    // Shaded wooden oak barrel
    b.fillStyle = '#7C4A22';
    b.fillRect(x, y, 22, 24);
    // Staves highlight & shadow
    b.fillStyle = '#B0723C';
    b.fillRect(x + 3, y, 5, 24);
    b.fillStyle = '#CC8E52';
    b.fillRect(x + 4, y + 1, 2, 22);
    b.fillStyle = '#573114';
    b.fillRect(x + 15, y, 7, 24);
    // Vertical stave grooves
    b.fillStyle = '#3B200B';
    b.fillRect(x + 7, y, 1, 24);
    b.fillRect(x + 14, y, 1, 24);
    // Iron hoops with rivets
    for (const hy of [4, 17]) {
      b.fillStyle = '#2B3036';
      b.fillRect(x, hy, 22, 3);
      b.fillStyle = '#828E99';
      b.fillRect(x + 2, hy, 6, 1);
      b.fillStyle = '#CBD5E1';
      b.fillRect(x + 10, hy + 1, 2, 1);
    }
  }
}

function drawHangingLantern(
  b: CanvasRenderingContext2D,
  x: number,
  y: number,
  glowRgb: string,
  isBright: boolean
) {
  // Soft warm ambient halo on the wall behind the lantern
  if (isBright) {
    const grad = b.createRadialGradient(x, y + 12, 2, x, y + 12, 54);
    grad.addColorStop(0, `rgba(${glowRgb}, 0.34)`);
    grad.addColorStop(0.5, `rgba(${glowRgb}, 0.10)`);
    grad.addColorStop(1, `rgba(${glowRgb}, 0)`);
    b.fillStyle = grad;
    b.fillRect(x - 54, y - 42, 108, 108);
  }
  // Chain
  b.fillStyle = '#1E1A16';
  b.fillRect(x - 1, CEIL_H, 2, y - CEIL_H + 2);
  // Brass hood
  b.fillStyle = '#1A1108';
  b.fillRect(x - 6, y + 2, 12, 4);
  b.fillStyle = '#C9963B';
  b.fillRect(x - 5, y + 3, 10, 2);
  // Glass core
  b.fillStyle = isBright ? '#FFE88A' : '#5E6873';
  b.fillRect(x - 4, y + 6, 8, 8);
  if (isBright) {
    b.fillStyle = '#FFFFFF';
    b.fillRect(x - 2, y + 8, 4, 4);
  }
  // Base cap
  b.fillStyle = '#2B1F14';
  b.fillRect(x - 5, y + 14, 10, 3);
}

function drawTimberBracket(
  b: CanvasRenderingContext2D,
  px: number,
  bc: BiomeColors,
  bayH: number
) {
  // Post shadow on wall
  b.fillStyle = 'rgba(0,0,0,0.28)';
  b.fillRect(px + 9, CEIL_H, 4, bayH);
  // Main pillar
  b.fillStyle = bc.postDark;
  b.fillRect(px - 1, CEIL_H, 10, bayH);
  b.fillStyle = bc.postMain;
  b.fillRect(px, CEIL_H, 8, bayH);
  // Specular edge & wood/metal grain
  b.fillStyle = bc.postLight;
  b.fillRect(px + 1, CEIL_H, 2, bayH);
  b.fillStyle = bc.postDark;
  b.fillRect(px + 6, CEIL_H, 2, bayH);

  // Diagonal knee braces up to the ceiling beam
  for (let i = 0; i < 8; i++) {
    b.fillStyle = bc.postMain;
    b.fillRect(px - 2 - i, CEIL_H + 10 - i, 3, 3);
    b.fillRect(px + 7 + i, CEIL_H + 10 - i, 3, 3);
  }

  // Iron bracket plate with corner rivets
  b.fillStyle = '#1E2126';
  b.fillRect(px - 1, CEIL_H + 1, 10, 9);
  b.fillStyle = bc.rivet;
  b.fillRect(px + 1, CEIL_H + 3, 2, 2);
  b.fillRect(px + 5, CEIL_H + 3, 2, 2);
  // Base boot plate
  b.fillStyle = '#1E2126';
  b.fillRect(px - 2, DECK_Y - 8, 12, 8);
  b.fillStyle = bc.rivet;
  b.fillRect(px, DECK_Y - 5, 2, 2);
  b.fillRect(px + 6, DECK_Y - 5, 2, 2);
}

export const MiningFloorCanvas: React.FC<MiningFloorCanvasProps> = ({
  floor,
  unlocked,
  level,
  hasWorker,
  boostMultiplier,
  pulseCounter,
  onMineTap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    unlocked,
    level,
    hasWorker,
    boostMultiplier,
    floor,
    flash: 0,
    lastPulse: pulseCounter,
  });

  stateRef.current.unlocked = unlocked;
  stateRef.current.level = level;
  stateRef.current.hasWorker = hasWorker;
  stateRef.current.boostMultiplier = boostMultiplier;
  stateRef.current.floor = floor;

  if (pulseCounter !== stateRef.current.lastPulse) {
    stateRef.current.lastPulse = pulseCounter;
    stateRef.current.flash = 1;
  }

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

    const f = floor;
    const pal = f.palette;
    const biome = getBiomeForFloor(f);
    const bc = BIOME_PALETTES[biome.kind];
    let wallImg: HTMLImageElement | null = null;

    const paintBackdrop = () => {
      const bayH = DECK_Y - CEIL_H; // 94 crisp virtual px tall

      // 1. Seamless high-resolution generated 16-bit pixel-art biome texture (exact aspect ratio, zero squish!)
      if (wallImg && wallImg.complete && wallImg.naturalWidth > 0) {
        const aspect = wallImg.naturalWidth / wallImg.naturalHeight;
        // Zoom slightly so fine brick/strata/crystal details read richly at bay height
        const drawH = Math.round(bayH * 1.18);
        const drawW = Math.round(drawH * aspect);
        const drawY = CEIL_H - Math.round((drawH - bayH) * 0.45);
        const startOff = (f.id * 59) % Math.max(1, drawW);

        b.save();
        b.beginPath();
        b.rect(SHAFT_W, CEIL_H, VW - SHAFT_W, bayH);
        b.clip();
        for (let dx = SHAFT_W - startOff; dx < VW; dx += drawW) {
          b.drawImage(wallImg, dx, drawY, drawW, drawH);
        }
        b.restore();

        // Subtle biome tint for foreground figure-ground clarity
        b.fillStyle = unlocked ? bc.tintUnlocked : bc.tintLocked;
        b.fillRect(SHAFT_W, CEIL_H, VW - SHAFT_W, bayH);
      } else {
        // Clean stone placeholder while decoding
        b.fillStyle = '#4B5765';
        b.fillRect(SHAFT_W, CEIL_H, VW - SHAFT_W, bayH);
        for (let row = 0; row < 6; row++) {
          const y = CEIL_H + 2 + row * 16;
          const off = (row % 2) * 20;
          for (let x = SHAFT_W + off; x < VW; x += 40) {
            b.fillStyle = '#5D6C7D';
            b.fillRect(x, y, 36, 13);
            b.fillStyle = '#738599';
            b.fillRect(x, y, 36, 2);
          }
        }
      }

      // 2. Ambient occlusion shadows under ceiling beam & along floor deck (huge depth boost!)
      const topAo = b.createLinearGradient(0, CEIL_H, 0, CEIL_H + 16);
      topAo.addColorStop(0, 'rgba(0,0,0,0.42)');
      topAo.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = topAo;
      b.fillRect(SHAFT_W, CEIL_H, VW - SHAFT_W, 16);

      const botAo = b.createLinearGradient(0, DECK_Y - 14, 0, DECK_Y);
      botAo.addColorStop(0, 'rgba(0,0,0,0)');
      botAo.addColorStop(1, 'rgba(0,0,0,0.38)');
      b.fillStyle = botAo;
      b.fillRect(SHAFT_W, DECK_Y - 14, VW - SHAFT_W, 14);

      // 3. Structural support pillars with iron gusset brackets
      for (const px of [196, 428]) {
        drawTimberBracket(b, px, bc, bayH);
      }

      // 3b. Dedicated Data Center architectural infrastructure (cable tray ladder, cold-aisle glass, wall monitor, floor vents)
      if (f.machineCategory === 'server') {
        const dcVariant = getServerVisualVariant(f.id);
        drawDataCenterBackdropExtras(b, SHAFT_W, VW, CEIL_H, DECK_Y, dcVariant, unlocked);
        // Sleek flush ceiling LED light bars mounted directly under the cable tray
        drawCeilingLedStrip(b, 124, CEIL_H + 19, dcVariant, unlocked);
        drawCeilingLedStrip(b, 314, CEIL_H + 19, dcVariant, unlocked);
        drawCeilingLedStrip(b, 496, CEIL_H + 19, dcVariant, unlocked);
      } else {
        // 4. Hanging brass mining lanterns casting warm pixel light pools
        drawHangingLantern(b, 114, CEIL_H + 5, bc.lanternGlow, unlocked);
        drawHangingLantern(b, 314, CEIL_H + 5, bc.lanternGlow, unlocked);
        drawHangingLantern(b, 536, CEIL_H + 5, bc.lanternGlow, unlocked);
      }

      // 5. Biome-matched ceiling beam with wood grain / rivets
      b.fillStyle = bc.beamMain;
      b.fillRect(SHAFT_W, 0, VW - SHAFT_W, CEIL_H);
      b.fillStyle = bc.beamTop;
      b.fillRect(SHAFT_W, 0, VW - SHAFT_W, 3);
      b.fillStyle = bc.beamDark;
      b.fillRect(SHAFT_W, CEIL_H - 2, VW - SHAFT_W, 2);
      // Seam grain & rivet detailing along beam
      for (let rx = SHAFT_W + 24; rx < VW; rx += 48) {
        b.fillStyle = bc.rivet;
        b.fillRect(rx, 4, 3, 2);
        b.fillStyle = bc.beamDark;
        b.fillRect(rx + 18, 2, 1, 6);
      }

      // 6. Left Vertical Golden Mine Elevator Shaft with cross-bracing & hoist rails
      b.fillStyle = '#2B1B0F';
      b.fillRect(0, 0, SHAFT_W, VH);
      b.fillStyle = '#4A311D';
      b.fillRect(2, 0, 24, VH);
      // Cross-bracing X-struts inside shaft
      b.fillStyle = '#332012';
      for (let sy = 0; sy < VH; sy += 24) {
        for (let k = 0; k < 20; k++) {
          b.fillRect(4 + k, sy + k, 2, 2);
          b.fillRect(22 - k, sy + k, 2, 2);
        }
      }
      // Thick timber walls
      b.fillStyle = '#734B2B';
      b.fillRect(1, 0, 5, VH);
      b.fillRect(22, 0, 5, VH);
      b.fillStyle = '#A67243';
      b.fillRect(2, 0, 2, VH);
      b.fillRect(23, 0, 2, VH);
      // Gleaming golden hoist rails
      b.fillStyle = '#C98A1C';
      b.fillRect(8, 0, 2, VH);
      b.fillRect(18, 0, 2, VH);
      b.fillStyle = '#FFE47A';
      b.fillRect(8, 0, 1, VH);
      b.fillRect(18, 0, 1, VH);
      // Center steel hoist cable
      b.fillStyle = '#6B7280';
      b.fillRect(13, 0, 2, VH);
      b.fillStyle = '#180E06';
      b.fillRect(SHAFT_W - 2, 0, 2, VH);

      // 7. Detailed biome-matched Floor Deck + layered under-strata
      b.fillStyle = '#1C1108';
      b.fillRect(SHAFT_W, DECK_Y - 2, VW - SHAFT_W, 2);
      b.fillStyle = bc.deckTop;
      b.fillRect(SHAFT_W, DECK_Y, VW - SHAFT_W, 8);
      b.fillStyle = bc.deckHi;
      b.fillRect(SHAFT_W, DECK_Y, VW - SHAFT_W, 2);
      // Plank / plate seams
      for (let x = SHAFT_W + 20; x < VW; x += 28) {
        b.fillStyle = '#26180C';
        b.fillRect(x, DECK_Y, 2, 8);
        b.fillStyle = bc.rivet;
        b.fillRect(x - 4, DECK_Y + 3, 2, 2);
      }
      // Deep strata base underneath walkway
      b.fillStyle = bc.deckUnder;
      b.fillRect(SHAFT_W, DECK_Y + 8, VW - SHAFT_W, VH - DECK_Y - 8);
      for (let x = SHAFT_W; x < VW; x += 18) {
        b.fillStyle = bc.deckStrata;
        b.fillRect(x + ((x / 18) % 2) * 5, DECK_Y + 11, 10, 6);
        b.fillRect(x + 6, DECK_Y + 19, 12, 6);
        if (biome.kind === 'magma' && (x / 18) % 3 === 0) {
          b.fillStyle = '#FFBE4F';
          b.fillRect(x + 8, DECK_Y + 13, 6, 2);
        }
      }

      // 8. Industrial Conveyor Belt track & steel end rollers
      const beltY = DECK_Y - 8;
      b.fillStyle = '#181411';
      b.fillRect(36, beltY - 2, 588, 10);
      b.fillStyle = '#332C26';
      b.fillRect(38, beltY, 584, 6);
      // Golden upper guide rail
      b.fillStyle = '#E8B339';
      b.fillRect(36, beltY - 2, 588, 2);
      b.fillStyle = '#FFF0A8';
      b.fillRect(36, beltY - 2, 588, 1);
      // End pulley drums
      for (const drumX of [36, 616]) {
        b.fillStyle = '#64748B';
        b.fillRect(drumX, beltY - 1, 8, 8);
        b.fillStyle = '#CBD5E1';
        b.fillRect(drumX + 2, beltY + 1, 4, 4);
      }

      // 9. Right-side supply props (UPS battery & coolant tank on Data Center floors, barrels elsewhere)
      if (f.machineCategory === 'server') {
        drawDataCenterProps(b, 594, DECK_Y, getServerVisualVariant(f.id), unlocked);
      } else {
        const isMetal = biome.kind === 'tech' || biome.kind === 'gilded';
        drawPixelBarrel(b, 594, DECK_Y - 24, isMetal);
        if (unlocked) {
          drawPixelBarrel(b, 570, DECK_Y - 22, isMetal);
        }
      }

      // 10. Detailed Brass-Rimmed Coin Collector Hopper Chute
      const hx = 626;
      const hy = DECK_Y - 38;
      b.fillStyle = 'rgba(0,0,0,0.35)';
      b.fillRect(hx + 3, hy + 4, 42, 34);
      // Chute shell
      b.fillStyle = '#171C22';
      b.fillRect(hx - 2, hy - 2, 44, 40);
      b.fillStyle = '#3B4856';
      b.fillRect(hx, hy, 40, 36);
      b.fillStyle = '#6E8299';
      b.fillRect(hx, hy, 40, 3);
      // Gilded rim hopper funnel
      b.fillStyle = '#C98F24';
      b.fillRect(hx - 4, hy - 4, 48, 6);
      b.fillStyle = '#FFE680';
      b.fillRect(hx - 2, hy - 3, 44, 2);
      // Recessed vault slot
      b.fillStyle = '#11161C';
      b.fillRect(hx + 6, hy + 10, 28, 18);
      // Brass side bolts
      b.fillStyle = '#F7C348';
      b.fillRect(hx + 2, hy + 6, 2, 2);
      b.fillRect(hx + 36, hy + 6, 2, 2);
      b.fillRect(hx + 2, hy + 30, 2, 2);
      b.fillRect(hx + 36, hy + 30, 2, 2);
    };

    wallImg = loadPixelTexture(biome.src, () => {
      paintBackdrop();
      drawFrame(0);
    });
    paintBackdrop();

    // Zero-GC particle pool
    const particles: Particle[] = Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.45,
      color: '#FFE066',
      size: 4,
    }));
    let cursor = 0;

    const spawnBurst = (cx: number, cy: number, color: string) => {
      for (let i = 0; i < 12; i++) {
        const p = particles[cursor % POOL_SIZE];
        cursor++;
        p.active = true;
        p.x = cx + (Math.random() - 0.5) * 44;
        p.y = cy + (Math.random() - 0.5) * 16;
        p.vx = (Math.random() - 0.5) * 110;
        p.vy = -52 - Math.random() * 56;
        p.life = 0;
        p.maxLife = 0.36 + Math.random() * 0.24;
        p.color = i % 3 === 0 ? '#FFFFFF' : color;
        p.size = i % 4 === 0 ? 5 : 3;
      }
    };

    const spawnSoftPuff = (px: number, py: number, color: string, vy = -18) => {
      const p = particles[cursor % POOL_SIZE];
      cursor++;
      p.active = true;
      p.x = px + (Math.random() - 0.5) * 6;
      p.y = py;
      p.vx = (Math.random() - 0.5) * 18;
      p.vy = vy - Math.random() * 14;
      p.life = 0;
      p.maxLife = 0.34 + Math.random() * 0.2;
      p.color = color;
      p.size = 2;
    };

    let t = floor.id * 1.7;
    let lastFlashSeen = 0;
    let ventTimer = 0;

    // Persistent articulated NPC crew patrolling rack stations
    const initialRigCount = unlocked ? Math.min(4, 1 + Math.floor((level - 1) / 4)) : 2;
    const initialStations = Array.from({ length: initialRigCount }, (_, r) => 62 + r * 124 + 22);
    const npcAgents: NpcAgent[] = [
      createNpcAgent(0, initialStations, 38, 52, 558),
      createNpcAgent(1, initialStations, 46, 52, 558),
    ];

    const drawRig = (rx: number, ry: number, r: number, active: boolean, boosted: boolean) => {
      // Upgraded full-height Data Center server cabinet (Floor 6, 7, 12, 13)
      if (f.machineCategory === 'server') {
        drawServerRack(ctx, rx - 4, ry, r, t, f, active, boosted, CEIL_H, DECK_Y);
        return;
      }

      // Upgraded distinct heavy-duty industrial ASIC hash tower (Floor 5, 8, 11)
      if (f.machineCategory === 'asic') {
        drawAsicUnit(ctx, rx, ry, r, t, f, active, boosted, CEIL_H, DECK_Y);
        return;
      }

      // Grounded contact shadow on wall & deck
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.fillRect(rx + 4, ry + 4, 58, 46);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(rx - 2, DECK_Y - 12, 62, 5);

      // Thick pixel outline + steel chassis
      ctx.fillStyle = '#121820';
      ctx.fillRect(rx - 2, ry - 2, 60, 50);
      ctx.fillStyle = '#384657';
      ctx.fillRect(rx, ry, 56, 46);
      // Top beveled brushed metal cap
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(rx, ry, 56, 4);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(rx + 2, ry + 1, 24, 2);
      // Side bevel shadow
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(rx + 52, ry + 4, 4, 42);
      // Recessed machine bay cavity
      ctx.fillStyle = '#0E141C';
      ctx.fillRect(rx + 6, ry + 8, 44, 32);

      // Corner mounting bolts
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(rx + 2, ry + 5, 2, 2);
      ctx.fillRect(rx + 52, ry + 5, 2, 2);
      ctx.fillRect(rx + 2, ry + 41, 2, 2);
      ctx.fillRect(rx + 52, ry + 41, 2, 2);

      if (f.machineCategory === 'basic_gpu' || f.machineCategory === 'advanced_gpu') {
        // Dual stacked GPU cards with copper heatpipes & spinning pixel fans
        for (let row = 0; row < 2; row++) {
          const sy = ry + 11 + row * 15;
          ctx.fillStyle = '#475569';
          ctx.fillRect(rx + 8, sy, 36, 11);
          ctx.fillStyle = '#64748B';
          ctx.fillRect(rx + 8, sy, 36, 2);
          // Copper heatpipe stripe
          ctx.fillStyle = '#D97736';
          ctx.fillRect(rx + 9, sy + 9, 34, 2);

          // Two detailed spinning fans
          const spinPhase = active ? Math.floor(t * (boosted ? 16 : 9) + r + row) % 2 : 0;
          for (const fx of [rx + 12, rx + 27]) {
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(fx, sy + 2, 9, 7);
            ctx.fillStyle = active ? (spinPhase === 0 ? pal.accent : '#94A3B8') : '#334155';
            if (spinPhase === 0) {
              ctx.fillRect(fx + 3, sy + 2, 3, 7);
              ctx.fillRect(fx + 1, sy + 4, 7, 3);
            } else {
              ctx.fillRect(fx + 1, sy + 2, 3, 3);
              ctx.fillRect(fx + 5, sy + 6, 3, 3);
              ctx.fillRect(fx + 5, sy + 2, 3, 3);
              ctx.fillRect(fx + 1, sy + 6, 3, 3);
            }
            ctx.fillStyle = active ? '#FFF9D6' : '#475569';
            ctx.fillRect(fx + 4, sy + 5, 1, 1);
          }
          // Activity LED
          ctx.fillStyle = active ? (boosted ? '#FB923C' : '#8BF03B') : '#64748B';
          ctx.fillRect(rx + 46, sy + 3, 3, 5);
        }
      } else {
        // Quantum cryo-chamber / experimental fusion core with glowing rings
        const pulse = active ? Math.sin(t * (boosted ? 10 : 5) + r) * 0.5 + 0.5 : 0;
        const coreColor = f.machineCategory === 'experimental' ? '#FBBF24' : '#38BDF8';
        ctx.fillStyle = active ? `rgba(${f.machineCategory === 'experimental' ? '251,191,36' : '56,189,248'}, ${0.15 + pulse * 0.25})` : 'rgba(60,90,110,0.12)';
        ctx.fillRect(rx + 10, ry + 10, 36, 28);
        // Brass/titanium containment rings
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(rx + 14, ry + 12, 28, 3);
        ctx.fillRect(rx + 14, ry + 33, 28, 3);
        // Glowing inner plasma orb
        ctx.fillStyle = active ? coreColor : '#334155';
        ctx.fillRect(rx + 19, ry + 17, 18, 14);
        ctx.fillStyle = active ? '#FFFFFF' : '#64748B';
        ctx.fillRect(rx + 23, ry + 20, 10, 8);
      }

      // Vertical brass exhaust pipe rising to ceiling beam
      ctx.fillStyle = '#1E150C';
      ctx.fillRect(rx + 24, CEIL_H, 8, ry - CEIL_H);
      ctx.fillStyle = biome.kind === 'earth' || biome.kind === 'magma' || biome.kind === 'gilded' ? '#B8833B' : '#64748B';
      ctx.fillRect(rx + 25, CEIL_H, 6, ry - CEIL_H);
      ctx.fillStyle = biome.kind === 'earth' || biome.kind === 'magma' || biome.kind === 'gilded' ? '#F5CE6E' : '#CBD5E1';
      ctx.fillRect(rx + 26, CEIL_H, 2, ry - CEIL_H);
    };

    const drawPixelCoin = (cx: number, cy: number) => {
      // Dark outline octagonal pixel coin
      ctx.fillStyle = '#1D1204';
      ctx.fillRect(cx, cy - 2, 10, 14);
      ctx.fillRect(cx - 2, cy, 14, 10);
      // Outer rim color
      ctx.fillStyle = f.coinColor;
      ctx.fillRect(cx, cy, 10, 10);
      ctx.fillRect(cx + 1, cy - 1, 8, 12);
      ctx.fillRect(cx - 1, cy + 1, 12, 8);
      // Lower shadow bevel
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(cx + 1, cy + 8, 8, 2);
      // Crisp bright specular highlight
      ctx.fillStyle = '#FFFCE0';
      ctx.fillRect(cx + 2, cy + 1, 4, 2);
      ctx.fillRect(cx + 1, cy + 2, 2, 3);
      // Inner emblem bar
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx + 4, cy + 3, 2, 4);
    };

    // Legacy drawMiner replaced by modular articulated drawUpgradedNpc in ./canvas/dataCenterSprites.ts

    const drawFrame = (dt: number) => {
      const s = stateRef.current;
      const spd = s.unlocked
        ? Math.min(3.5, (1 + Math.log10(s.level + 1) * 0.4) * Math.sqrt(s.boostMultiplier))
        : 0;
      if (s.unlocked) t += dt * spd;

      if (s.flash > lastFlashSeen && s.unlocked) {
        spawnBurst(VW * 0.5, 68, '#FFE066');
        const activeCrew = s.hasWorker ? 2 : 1;
        for (let w = 0; w < activeCrew; w++) {
          triggerNpcCheer(npcAgents[w], 0.45);
        }
      }
      if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 3.5);
      lastFlashSeen = s.flash;

      ctx.drawImage(bg, 0, 0);

      // Animated rising ore minecart carrying glittering coins in the golden left shaft
      if (s.unlocked) {
        const liftY = VH - ((Math.floor(t * 36 + f.id * 23)) % (VH + 20));
        ctx.fillStyle = '#1A1108';
        ctx.fillRect(4, liftY - 2, 20, 16);
        ctx.fillStyle = '#64748B';
        ctx.fillRect(6, liftY + 2, 16, 10);
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(6, liftY + 2, 16, 2);
        // Heaped coins inside cart
        ctx.fillStyle = f.coinColor;
        ctx.fillRect(8, liftY - 1, 12, 4);
        ctx.fillStyle = '#FFFCE0';
        ctx.fillRect(10, liftY, 4, 2);
        // Small guide wheels
        ctx.fillStyle = '#FFE066';
        ctx.fillRect(7, liftY + 12, 3, 2);
        ctx.fillRect(18, liftY + 12, 3, 2);
      }

      // Conveyor moving rubber treads
      const beltOff = Math.floor(t * 48) % 16;
      ctx.fillStyle = '#85705A';
      for (let bx = 42 + beltOff; bx < 614; bx += 16) {
        ctx.fillRect(bx, DECK_Y - 7, 6, 4);
      }

      // Crisp 2x-detailed mining rigs / upgraded Data Center server cabinets
      const rigCount = s.unlocked ? Math.min(4, 1 + Math.floor((s.level - 1) / 4)) : 2;
      const stations: number[] = [];
      for (let r = 0; r < rigCount; r++) {
        const rx = 62 + r * 124;
        const ry = 48;
        drawRig(rx, ry, r, s.unlocked, s.boostMultiplier > 1);
        stations.push(rx + 22);
      }

      // Subtle rising cool exhaust wisps on active Data Center floors
      if (s.unlocked && f.machineCategory === 'server' && dt > 0) {
        ventTimer += dt * (s.boostMultiplier > 1 ? 1.8 : 1);
        if (ventTimer >= 0.42) {
          ventTimer = 0;
          const pick = Math.floor(Math.random() * rigCount);
          const rx = 62 + pick * 124;
          const wispColor = f.id === 12 ? '#E0F2FE' : f.id === 7 ? '#93C5FD' : '#A7F3D0';
          spawnSoftPuff(rx + 28, 36, wispColor, -22);
        }
      }

      // Detailed octagonal pixel coins riding the belt into the collector chute
      if (s.unlocked) {
        const count = Math.min(8, 3 + Math.floor(Math.log10(s.level + 1) * 2));
        for (let ci = 0; ci < count; ci++) {
          const cx = 44 + (Math.floor(t * 48 + ci * (550 / count)) % 564);
          drawPixelCoin(cx, DECK_Y - 22);
        }

        // Articulated 16-bit NPCs patrolling between racks, pausing to inspect/scan & hopping on tap!
        const crewCount = s.hasWorker ? 2 : 1;
        const npcSpeedMult = s.boostMultiplier > 1 ? 1.32 : 1;
        for (let w = 0; w < crewCount; w++) {
          const agent = npcAgents[w];
          if (dt > 0) {
            const ev = stepNpcAgent(agent, dt, {
              minX: 52,
              maxX: 558,
              stations,
              speedMultiplier: npcSpeedMult,
            });
            if (ev.footstep) {
              spawnSoftPuff(
                agent.x + 8,
                DECK_Y - 5,
                f.machineCategory === 'server' ? 'rgba(186,230,253,0.75)' : 'rgba(226,204,168,0.68)',
                -10
              );
            }
          }
          const archetype = getNpcArchetypeForFloor(f, w === 1);
          drawUpgradedNpc(ctx, agent, DECK_Y - 4, archetype, pal.accent, t);
        }
      } else {
        // Warm un-excavated timber hazard stripes (never pitch-black!)
        ctx.fillStyle = 'rgba(32, 22, 14, 0.36)';
        ctx.fillRect(SHAFT_W, 0, VW - SHAFT_W, VH);
        for (let sx = SHAFT_W; sx < VW; sx += 36) {
          ctx.fillStyle = 'rgba(247, 195, 72, 0.72)';
          ctx.fillRect(sx, DECK_Y, 16, 8);
          ctx.fillStyle = 'rgba(30, 20, 12, 0.6)';
          ctx.fillRect(sx + 16, DECK_Y, 16, 8);
        }
      }

      // Coin hopper active glowing intake bar
      const slotGlow = s.unlocked ? (Math.floor(t * 6) % 2 === 0 ? '#A3FF52' : '#70E338') : '#475569';
      ctx.fillStyle = slotGlow;
      ctx.fillRect(636, DECK_Y - 22, 20, 6);
      if (s.unlocked) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(638, DECK_Y - 21, 8, 2);
      }

      // Tap flash highlight
      if (s.flash > 0) {
        ctx.fillStyle = `rgba(255, 240, 150, ${s.flash * 0.25})`;
        ctx.fillRect(SHAFT_W, 0, VW - SHAFT_W, VH);
      }

      // Crisp pixel spark bursts
      for (let i = 0; i < POOL_SIZE; i++) {
        const p = particles[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.vy += 180 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    };

    drawFrame(0);
    if (!unlocked) return;

    let rafId = 0;
    let lastTick = performance.now();
    let acc = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - lastTick) / 1000, 0.05);
      lastTick = now;
      acc += dt * 1000;
      if (acc >= ACTIVE_FRAME_MS) {
        drawFrame(Math.min(0.08, acc / 1000));
        acc = 0;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [floor, unlocked]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!unlocked) return;
    stateRef.current.flash = 1;
    onMineTap?.(e.clientX, e.clientY);
  };

  return (
    <canvas
      ref={canvasRef}
      width={VW}
      height={VH}
      data-testid={`floor-canvas-${floor.id}`}
      onClick={handleClick}
      className={`pixelated block w-full h-full touch-manipulation select-none ${unlocked ? 'cursor-pointer' : 'cursor-default'}`}
      aria-label={`${floor.name} pixel mining bay`}
    />
  );
};
