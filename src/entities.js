import { LAYOUT, SPECIMENS } from './config.js';

/**
 * Reusable interactive PressureValve entity linked to an autoclave chamber.
 */
export class PressureValve {
  constructor(chamberId, x, y) {
    this.chamberId = chamberId;
    this.x = x;
    this.y = y;
    this.radius = 11;
    this.open = true; // true = ready to pressurize
    this.rotation = 0;
    this.lockTimer = 0; // temporary lock in seconds
  }

  toggle() {
    if (this.lockTimer > 0) return false;
    this.open = !this.open;
    this.rotation += Math.PI / 2;
    return true;
  }

  contains(px, py) {
    const dx = px - this.x;
    const dy = py - this.y;
    return dx * dx + dy * dy <= (this.radius + 5) * (this.radius + 5);
  }
}

/**
 * Reusable interactive AlignmentControl entity for a chamber.
 */
export class AlignmentControl {
  constructor(chamberId, x, y) {
    this.chamberId = chamberId;
    this.x = x;
    this.y = y;
    this.w = 56;
    this.h = 18;
    this.aligned = true;
  }

  toggle() {
    this.aligned = !this.aligned;
  }

  contains(px, py) {
    return px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h;
  }
}

/**
 * Reusable AutoclaveChamber entity supporting visual states:
 * 'inactive' (idle), 'processing' (sterilizing), 'sterilized' (complete), 'contaminated'.
 */
export class AutoclaveChamber {
  constructor(slot) {
    Object.assign(this, slot);
    this.trayId = null;
    this.state = 'idle'; // 'idle' | 'loaded' | 'sterilizing' | 'complete' | 'contaminated'
    this.progress = 0;
    this.duration = 4.0;
    this.temperature = 24;
    this.pressure = 101;
    this.targetPressure = 150;
    this.doorOpen = 1; // 0 = sealed, 1 = open
    this.valve = new PressureValve(slot.id, slot.x + slot.w / 2 + 18, 246);
    this.alignment = new AlignmentControl(slot.id, slot.x + 18, slot.y + slot.h + 10);
  }

  getVisualState() {
    if (this.state === 'sterilizing') return 'processing';
    if (this.state === 'complete') return 'sterilized';
    if (this.state === 'contaminated') return 'contaminated';
    return 'inactive';
  }
}

/**
 * Reusable FloraTray entity.
 */
export class FloraTray {
  constructor(specimen, slot, index) {
    this.id = `tray-${index + 1}`;
    this.specimenId = specimen.id;
    this.name = specimen.name;
    this.color = specimen.color;
    this.accent = specimen.accent;
    this.targetTemp = specimen.targetTemp;
    this.cycleDuration = specimen.cycleDuration;
    this.safeMinKpa = specimen.safeMinKpa ?? 125;
    this.safeMaxKpa = specimen.safeMaxKpa ?? 185;
    this.x = slot.x;
    this.y = slot.y;
    this.homeX = slot.x;
    this.homeY = slot.y;
    this.w = slot.w;
    this.h = slot.h;
    this.state = 'raw'; // 'raw' | 'in_chamber' | 'sterile' | 'contaminated' | 'archived'
    this.chamberId = null;
    this.spores = 3 + (index % 2);
    this.shimmer = 0;
  }

  getVisualState() {
    if (this.state === 'sterile' || this.state === 'archived') return 'sterilized';
    if (this.state === 'contaminated') return 'contaminated';
    if (this.state === 'in_chamber') return 'processing';
    return 'inactive';
  }
}

/**
 * Creates the initial set of autoclave chambers.
 */
export function createChambers() {
  return LAYOUT.chamberSlots.map((slot) => new AutoclaveChamber(slot));
}

/**
 * Creates the initial batch of sealed flora trays on the intake bench.
 */
export function createFloraTrays() {
  return SPECIMENS.map((specimen, index) => {
    const slot = LAYOUT.intakeSlots[index];
    return new FloraTray(specimen, slot, index);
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
