import { LAYOUT, SPECIMENS } from './config.js';

/**
 * Creates the initial set of autoclave chambers.
 */
export function createChambers() {
  return LAYOUT.chamberSlots.map((slot) => ({
    ...slot,
    trayId: null,
    state: 'idle', // 'idle' | 'loaded' | 'sterilizing' | 'complete'
    progress: 0,
    duration: 4.0,
    temperature: 24,
    pressure: 101,
    doorOpen: 1, // 0 = sealed, 1 = open
  }));
}

/**
 * Creates the initial batch of sealed flora trays on the intake bench.
 */
export function createFloraTrays() {
  return SPECIMENS.map((specimen, index) => {
    const slot = LAYOUT.intakeSlots[index];
    return {
      id: `tray-${index + 1}`,
      specimenId: specimen.id,
      name: specimen.name,
      color: specimen.color,
      accent: specimen.accent,
      targetTemp: specimen.targetTemp,
      cycleDuration: specimen.cycleDuration,
      x: slot.x,
      y: slot.y,
      homeX: slot.x,
      homeY: slot.y,
      w: slot.w,
      h: slot.h,
      state: 'raw', // 'raw' | 'in_chamber' | 'sterile' | 'archived'
      chamberId: null,
      spores: 3 + (index % 2),
      shimmer: 0,
    };
  });
}

/**
 * Ambient mist particles for the glass conservatory atmosphere.
 */
export function createAmbientParticles(count = 28, worldW = 1280, worldH = 720) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * worldW,
      y: Math.random() * (worldH * 0.72),
      r: 1.5 + Math.random() * 2.8,
      vx: 6 + Math.random() * 10,
      vy: -3 + Math.random() * 6,
      alpha: 0.08 + Math.random() * 0.18,
      kind: 'mist',
    });
  }
  return particles;
}
