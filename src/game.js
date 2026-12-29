import { LAYOUT, WORLD } from './config.js';
import { createAmbientParticles, createChambers, createFloraTrays } from './entities.js';
import { renderScene } from './renderer.js';

const STORAGE_KEY = 'herbarium_autoclave_progress_v1';
const MAX_LEVEL = 6;

/**
 * Main Herbarium Autoclave game controller and simulation loop.
 */
export class HerbariumGame {
  constructor(canvas, hud) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hud = hud;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.progress = this.loadProgress();

    this.viewport = {
      width: window.innerWidth,
      height: window.innerHeight,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    };

    this.state = this.createInitialState(1);
    this.mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'victory' | 'failed'
    this.bindEvents();
    this.resize();
    this.syncHud();
    this.syncOverlay();
  }

  setMode(mode) {
    this.mode = mode;
    this.syncOverlay();
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.setMode('paused');
    } else if (this.mode === 'paused') {
      this.setMode('playing');
    }
  }

  handleOverlayPrimary() {
    if (this.mode === 'menu' || this.mode === 'paused') {
      this.setMode('playing');
    } else if (this.mode === 'victory') {
      if (this.state.level < MAX_LEVEL) {
        this.nextLevel();
      } else {
        this.selectLevel(1);
      }
      this.setMode('playing');
    } else if (this.mode === 'failed') {
      this.reset();
      this.setMode('playing');
    }
  }

  syncOverlay() {
    if (!this.hud.overlay) return;
    if (this.mode === 'playing') {
      this.hud.overlay.classList.add('hidden');
      if (this.hud.btnPause) this.hud.btnPause.textContent = 'Pause';
      return;
    }
    this.hud.overlay.classList.remove('hidden');
    if (this.hud.btnPause) {
      this.hud.btnPause.textContent = this.mode === 'paused' ? 'Resume' : 'Pause';
    }

    if (this.mode === 'menu') {
      this.hud.overlayKicker.textContent = 'Botanical Glass Conservatory';
      this.hud.overlayTitle.textContent = 'Herbarium Autoclave';
      this.hud.overlayBody.textContent =
        'Load sealed flora trays into brass autoclave chambers, tune pressure to each specimen’s safe band, watch the tide currents, and protect trays from spore drift.';
      this.hud.overlayPrimary.textContent = 'Start Lab';
      this.hud.overlaySecondary.hidden = true;
    } else if (this.mode === 'paused') {
      this.hud.overlayKicker.textContent = `Level ${this.state.level} Paused`;
      this.hud.overlayTitle.textContent = 'Lab Paused';
      this.hud.overlayBody.textContent = 'Timers, pressure flow, and spore-drift hazards are frozen.';
      this.hud.overlayPrimary.textContent = 'Resume';
      this.hud.overlaySecondary.hidden = false;
      this.hud.overlaySecondary.textContent = 'Restart Level';
    } else if (this.mode === 'victory') {
      const hasNext = this.state.level < MAX_LEVEL;
      if (hasNext) {
        this.hud.overlayKicker.textContent = 'Sterilization Complete';
        this.hud.overlayTitle.textContent = `Level ${this.state.level} Cleared!`;
        this.hud.overlayBody.textContent = `All specimens preserved in ${this.state.cycles} cycle${this.state.cycles === 1 ? '' : 's'}. Progress has been saved.`;
        this.hud.overlayPrimary.textContent = `Next Level (L${this.state.level + 1})`;
        this.hud.overlaySecondary.hidden = false;
        this.hud.overlaySecondary.textContent = 'Replay Level';
      } else {
        const totalCleared = this.progress.completedLevels.length;
        const totalBestCycles = Object.values(this.progress.bestCycles).reduce(
          (sum, val) => sum + (Number(val) || 0),
          0
        );
        this.hud.overlayKicker.textContent = 'Grand Herbarium Conservatory';
        this.hud.overlayTitle.textContent = 'Campaign Complete!';
        this.hud.overlayBody.textContent =
          `Mastered ${totalCleared} / ${MAX_LEVEL} stages with a combined best of ${totalBestCycles} cycle${totalBestCycles === 1 ? '' : 's'}. Final stage cleared in ${this.state.cycles} cycle${this.state.cycles === 1 ? '' : 's'}.`;
        this.hud.overlayPrimary.textContent = 'Replay Campaign (L1)';
        this.hud.overlaySecondary.hidden = false;
        this.hud.overlaySecondary.textContent = 'Replay Final Stage';
      }
    } else if (this.mode === 'failed') {
      this.hud.overlayKicker.textContent = 'Contamination Limit Reached';
      this.hud.overlayTitle.textContent = `Level ${this.state.level} Failed`;
      this.hud.overlayBody.textContent = `${this.state.contaminationFaults} / ${this.state.maxFaults} contamination faults reached. Check valves, alignment, and pressure bands before cycling.`;
      this.hud.overlayPrimary.textContent = 'Retry Level';
      this.hud.overlaySecondary.hidden = true;
    }
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.min(MAX_LEVEL, Math.max(1, Number(parsed.unlockedLevel) || 1)),
          completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
          bestCycles: parsed.bestCycles && typeof parsed.bestCycles === 'object' ? parsed.bestCycles : {},
        };
      }
    } catch {
      // Ignore storage access errors
    }
    return { unlockedLevel: 1, completedLevels: [], bestCycles: {} };
  }

  saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
    } catch {
      // Ignore storage access errors
    }
  }

  selectLevel(level) {
    if (level < 1 || level > MAX_LEVEL) return;
    if (level > this.progress.unlockedLevel) {
      this.state.statusMessage = `Level ${level} is locked — complete Level ${level - 1} first.`;
      this.syncHud();
      return;
    }
    this.state = this.createInitialState(level);
    this.mode = 'playing';
    this.syncHud();
    this.syncOverlay();
  }

  createInitialState(level = 1) {
    const allTrays = createFloraTrays();
    const isTutorial = level === 1;
    const isDual = level === 2;
    const isTriple = level === 3;
    const isBonus1 = level === 5;
    const isBonus2 = level === 6;
    const trays = isTutorial
      ? allTrays.slice(0, 1)
      : isDual
        ? allTrays.slice(0, 2)
        : isTriple
          ? allTrays.slice(0, 3)
          : allTrays;

    // Bonus stages mark trays as fragile (narrower tolerance & higher pressure sensitivity)
    if (isBonus1 || isBonus2) {
      for (const tray of trays) {
        tray.fragile = true;
        if (isBonus2) {
          tray.safeMinKpa = Math.min(tray.safeMaxKpa - 15, tray.safeMinKpa + 5);
          tray.safeMaxKpa = Math.max(tray.safeMinKpa + 15, tray.safeMaxKpa - 5);
        }
      }
    }

    return {
      time: 0,
      level,
      cycles: 0,
      contaminationFaults: 0,
      maxFaults: isBonus2 ? 1 : isBonus1 ? 2 : isTriple ? 3 : level === 4 ? 2 : 99,
      chambers: createChambers(),
      trays,
      particles: createAmbientParticles(28, WORLD.width, WORLD.height),
      selectedTrayId: null,
      selectedChamberId: 'chamber-1',
      dragTrayId: null,
      dragOffsetX: 0,
      dragOffsetY: 0,
      hoverTrayId: null,
      hoverChamberId: null,
      tidePhase: 'flood', // 'flood' (forward +) | 'ebb' (reverse -)
      tideTimer: 0,
      tideDuration: isBonus2 ? 3.6 : isBonus1 ? 4.2 : isTriple ? 6.0 : isDual ? 8.0 : isTutorial ? 12.0 : 5.0,
      tideReversalWarning: false,
      bufferPressure: 140, // shared pressure buffer chamber reserve
      isolationGateOpen: true, // true = open (hazards can pass), false = sealed (blocks spore drift)
      isolationGateTimer: 0,
      hazards: [],
      hazardSpawnTimer: isTutorial ? 9999 : isBonus2 ? 1.2 : isBonus1 ? 1.5 : isDual ? 2.5 : 1.8,
      levelComplete: false,
      levelFailed: false,
      statusMessage: isTutorial
        ? 'Tutorial (Level 1): Drag Silver Fern into Autoclave A, check valve [V] & align [A], then press Seal & Cycle.'
        : isDual
          ? 'Level 2 (Dual Targets): Sterilize Silver Fern & Glass Orchid with tighter 8s tide cycles and spore drift!'
          : isTriple
            ? 'Level 3 (Triple Trays): Sterilize 3 specimens with 6s tide reversals! Fault limit: 3.'
            : isBonus1
              ? 'Bonus I (Level 5): Fragile Flora Network — 4.2s tide reversals, use Isolation Gate [G] to block spores!'
              : isBonus2
                ? 'Bonus II (Level 6): Master Conservatory — narrower safe bands, 3.6s reversals & 1-fault limit!'
                : 'Level ' + level + ' (Advanced Conservatory): 4 specimens, 5s tide reversals & strict 2-fault limit!',
    };
  }

  start() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  reset() {
    this.state = this.createInitialState(this.state.level);
    this.mode = 'playing';
    this.syncHud();
    this.syncOverlay();
  }

  nextLevel() {
    this.state = this.createInitialState(this.state.level + 1);
    this.mode = 'playing';
    this.syncHud();
    this.syncOverlay();
  }

  sealAndCycleAll() {
    let started = 0;
    for (const chamber of this.state.chambers) {
      if (chamber.state === 'loaded' && chamber.trayId) {
        const tray = this.state.trays.find((t) => t.id === chamber.trayId);
        chamber.state = 'sterilizing';
        chamber.progress = 0;
        chamber.duration = tray ? tray.cycleDuration : 4.0;
        chamber.doorOpen = 0;
        started++;
      }
    }

    if (started > 0) {
      this.state.cycles += started;
      this.state.statusMessage = `Sealed ${started} chamber${started > 1 ? 's' : ''}. Sterilizing specimens...`;
    } else {
      this.state.statusMessage = 'Load at least one unsterilized tray into an autoclave chamber first.';
    }
    this.syncHud();
  }

  update(dt) {
    if (this.mode !== 'playing') return;
    this.state.time += dt;

    // Periodic tide current cycle (flood <-> ebb) with 1.5s delayed reversal warning
    this.state.tideTimer += dt;
    const remTide = this.state.tideDuration - this.state.tideTimer;
    this.state.tideReversalWarning = remTide <= 1.5 && remTide > 0;
    if (this.state.tideTimer >= this.state.tideDuration) {
      this.state.tideTimer = 0;
      this.state.tideReversalWarning = false;
      this.state.tidePhase = this.state.tidePhase === 'flood' ? 'ebb' : 'flood';
      this.state.statusMessage =
        this.state.tidePhase === 'flood'
          ? 'Tide Current: FLOOD phase — pressure flowing forward (→).'
          : 'Tide Current: EBB phase — pressure flow reversed (←).';
    }

    // Contamination isolation gate timer (auto-vents after 5s)
    if (!this.state.isolationGateOpen) {
      this.state.isolationGateTimer -= dt;
      if (this.state.isolationGateTimer <= 0) {
        this.state.isolationGateOpen = true;
        this.state.isolationGateTimer = 0;
        this.state.statusMessage = 'Isolation Gate auto-vented OPEN.';
      }
    }

    // Smooth shared pressure buffer chamber reserve
    const anySterilizing = this.state.chambers.some((c) => c.state === 'sterilizing');
    const bufferTarget = anySterilizing ? (this.state.tidePhase === 'flood' ? 168 : 122) : 140;
    this.state.bufferPressure += (bufferTarget - this.state.bufferPressure) * Math.min(1, dt * 1.4);

    // Update autoclave chambers
    let anyChanged = false;
    const tideDir = this.state.tidePhase === 'flood' ? 1 : -1;
    for (const chamber of this.state.chambers) {
      if (chamber.valve && chamber.valve.lockTimer > 0) {
        chamber.valve.lockTimer = Math.max(0, chamber.valve.lockTimer - dt);
      }
      if (chamber.errorFlash && chamber.errorFlash > 0) {
        chamber.errorFlash = Math.max(0, chamber.errorFlash - dt);
      }
      if (chamber.state === 'sterilizing') {
        chamber.progress += dt / chamber.duration;
        chamber.temperature = Math.min(125, chamber.temperature + dt * 32);
        // Ramp chamber pressure smoothly toward the player's targetPressure, nudged by tide flow if valve is open
        const diff = chamber.targetPressure - chamber.pressure;
        const unstableBoost = this.state.level >= 4 ? 1.65 : 1.0;
        const tideDrift = chamber.valve.open ? tideDir * dt * 6 * unstableBoost : 0;
        chamber.pressure += Math.sign(diff) * Math.min(Math.abs(diff), dt * 48) + tideDrift;
        chamber.pressure = Math.max(101, Math.min(208, chamber.pressure));

        // Emit steam particles while sterilizing
        if (Math.random() < dt * 10) {
          this.state.particles.push({
            x: chamber.x + 28 + Math.random() * (chamber.w - 56),
            y: chamber.y + 8,
            r: 4 + Math.random() * 6,
            vx: (Math.random() - 0.5) * 18,
            vy: -28 - Math.random() * 24,
            alpha: 0.35,
            kind: 'steam',
          });
        }

        if (chamber.progress >= 1) {
          chamber.progress = 1;
          chamber.doorOpen = 1;
          const tray = this.state.trays.find((t) => t.id === chamber.trayId);
          const inSafeBand =
            !tray ||
            (chamber.targetPressure >= tray.safeMinKpa &&
              chamber.targetPressure <= tray.safeMaxKpa);

          if (inSafeBand) {
            chamber.state = 'complete';
            if (tray) {
              tray.state = 'sterile';
              tray.spores = 0;
            }
            this.state.statusMessage = `${chamber.label} sterilized cleanly at ${Math.round(chamber.targetPressure)} kPa! Click tray to archive.`;
          } else {
            chamber.state = 'contaminated';
            if (tray) {
              tray.state = 'contaminated';
              tray.spores = Math.max(tray.spores, 4);
            }
            this.state.statusMessage = `${chamber.label} pressure fault! ${tray.name} needs ${tray.safeMinKpa}–${tray.safeMaxKpa} kPa (set ${Math.round(chamber.targetPressure)} kPa).`;
          }
          anyChanged = true;
        }
      } else {
        chamber.temperature = Math.max(24, chamber.temperature - dt * 16);
        chamber.pressure = Math.max(101, chamber.pressure - dt * 20);
      }
    }

    // Update drifting airborne spore-drift contamination hazards
    this.state.hazardSpawnTimer -= dt;
    if (this.state.hazardSpawnTimer <= 0 && this.state.hazards.length < 4) {
      this.state.hazardSpawnTimer = 5.5;
      const fromLeft = this.state.tidePhase === 'flood';
      this.state.hazards.push({
        x: fromLeft ? -24 : WORLD.width + 24,
        y: 350 + Math.random() * 210,
        r: 20 + Math.random() * 10,
        speed: 44 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
      });
    }

    for (let i = this.state.hazards.length - 1; i >= 0; i--) {
      const h = this.state.hazards[i];
      h.x += tideDir * h.speed * dt;
      h.y += Math.sin(this.state.time * 2.2 + h.phase) * 14 * dt;

      // Check collision with vulnerable (unsealed / misaligned) trays
      if (!this.state.isolationGateOpen) {
        // Isolation gate blocks drifting spore clouds near the bench
        if (h.x > 160 && h.x < 920 && h.y > 460) {
          this.state.hazards.splice(i, 1);
          continue;
        }
      }
      for (const tray of this.state.trays) {
        if (tray.state === 'archived' || tray.state === 'sterile') continue;
        // Sealed sterilizing chamber protects the tray inside
        if (tray.chamberId) {
          const ch = this.state.chambers.find((c) => c.id === tray.chamberId);
          if (ch && ch.state === 'sterilizing') continue;
          if (ch && ch.alignment && ch.alignment.aligned && ch.valve.open) continue;
        }
        const cx = tray.x + tray.w / 2;
        const cy = tray.y + tray.h / 2;
        const dist = Math.hypot(h.x - cx, h.y - cy);
        if (dist < h.r + 36) {
          if (tray.state !== 'contaminated') {
            tray.state = 'contaminated';
            tray.spores = Math.min(6, tray.spores + 2);
            this.state.statusMessage = `Spore drift contaminated ${tray.name}! Load into a sealed chamber to sterilize.`;
            anyChanged = true;
          }
          this.state.hazards.splice(i, 1);
          break;
        }
      }

      if (h.x < -60 || h.x > WORLD.width + 60) {
        this.state.hazards.splice(i, 1);
      }
    }

    // Update ambient mist and steam particles
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const p = this.state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.kind === 'steam') {
        p.r += dt * 10;
        p.alpha -= dt * 0.28;
        if (p.alpha <= 0) {
          this.state.particles.splice(i, 1);
        }
      } else {
        if (p.x > WORLD.width + 10) p.x = -10;
        if (p.y < -10) p.y = WORLD.height * 0.7;
        if (p.y > WORLD.height * 0.72) p.y = 0;
      }
    }

    if (anyChanged || Math.floor(this.state.time * 4) !== Math.floor((this.state.time - dt) * 4)) {
      this.syncHud();
    }
  }

  render() {
    renderScene(this.ctx, this.state, this.viewport);
  }

  syncHud() {
    const archived = this.state.trays.filter((t) => t.state === 'archived').length;
    const peakPressure = Math.round(
      Math.max(101, ...this.state.chambers.map((c) => c.pressure))
    );

    if (this.hud.level) this.hud.level.textContent = String(this.state.level);
    if (this.hud.archived) this.hud.archived.textContent = `${archived} / ${this.state.trays.length}`;
    if (this.hud.tide) {
      const rem = Math.max(0, Math.ceil(this.state.tideDuration - this.state.tideTimer));
      const label = this.state.tidePhase === 'flood' ? 'FLOOD →' : '← EBB';
      this.hud.tide.textContent = `${label} ${rem}s`;
      this.hud.tide.style.color = this.state.tidePhase === 'flood' ? '#76d49f' : '#f2b45c';
    }
    if (this.hud.faults) {
      this.hud.faults.textContent =
        this.state.maxFaults < 99
          ? `${this.state.contaminationFaults} / ${this.state.maxFaults}`
          : String(this.state.contaminationFaults);
      this.hud.faults.style.color = this.state.contaminationFaults > 0 ? '#f0958a' : '#f0e8d5';
    }
    if (this.hud.cycles) this.hud.cycles.textContent = String(this.state.cycles);
    if (this.hud.pressure) {
      this.hud.pressure.textContent = `${peakPressure} kPa`;
      this.hud.pressure.style.color =
        peakPressure >= 195 ? '#f0958a' : peakPressure >= 165 ? '#f2b45c' : '#f0e8d5';
    }
    if (this.hud.status) {
      const msg = this.state.statusMessage;
      this.hud.status.textContent = msg;
      this.hud.status.classList.remove('alert-danger', 'alert-warn', 'alert-ok');
      const lower = msg.toLowerCase();
      if (lower.includes('fault') || lower.includes('failed') || lower.includes('invalid') || lower.includes('contaminated')) {
        this.hud.status.classList.add('alert-danger');
      } else if (lower.includes('ebb') || lower.includes('over-pressure') || lower.includes('under-pressure') || lower.includes('spore')) {
        this.hud.status.classList.add('alert-warn');
      } else if (lower.includes('complete') || lower.includes('sterilized cleanly') || lower.includes('archived')) {
        this.hud.status.classList.add('alert-ok');
      }
    }
    if (this.hud.levelButtons) {
      for (const btn of this.hud.levelButtons) {
        const lvl = Number(btn.dataset.level);
        btn.disabled = lvl > this.progress.unlockedLevel;
        btn.classList.toggle('active', lvl === this.state.level);
        btn.classList.toggle('completed', this.progress.completedLevels.includes(lvl));
        const best = this.progress.bestCycles[lvl];
        btn.title = best
          ? `Level ${lvl} (Best: ${best} cycle${best > 1 ? 's' : ''})`
          : lvl > this.progress.unlockedLevel
            ? `Level ${lvl} (Locked)`
            : `Level ${lvl}`;
      }
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scale = Math.min(width / WORLD.width, height / WORLD.height);
    this.viewport = {
      width,
      height,
      scale,
      offsetX: (width - WORLD.width * scale) / 2,
      offsetY: (height - WORLD.height * scale) / 2,
    };
  }

  toWorldPoint(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left - this.viewport.offsetX) / this.viewport.scale;
    const y = (clientY - rect.top - this.viewport.offsetY) / this.viewport.scale;
    return { x, y };
  }

  hitTray(pt) {
    for (let i = this.state.trays.length - 1; i >= 0; i--) {
      const t = this.state.trays[i];
      if (t.state === 'archived') continue;
      if (pt.x >= t.x && pt.x <= t.x + t.w && pt.y >= t.y && pt.y <= t.y + t.h) {
        return t;
      }
    }
    return null;
  }

  hitChamber(pt) {
    return (
      this.state.chambers.find(
        (c) => pt.x >= c.x && pt.x <= c.x + c.w && pt.y >= c.y && pt.y <= c.y + c.h
      ) || null
    );
  }

  registerFault(reason) {
    this.state.contaminationFaults += 1;
    if (this.state.contaminationFaults >= this.state.maxFaults) {
      this.state.levelFailed = true;
      this.state.statusMessage = `Batch Failed (${this.state.contaminationFaults}/${this.state.maxFaults} faults): ${reason} Press [R] or Reset to retry.`;
      this.setMode('failed');
    } else {
      const limitStr = this.state.maxFaults < 99 ? ` (${this.state.contaminationFaults}/${this.state.maxFaults} faults)` : '';
      this.state.statusMessage = `${reason}${limitStr}`;
    }
    this.syncHud();
  }

  archiveTray(tray) {
    if (tray.chamberId) {
      const prev = this.state.chambers.find((c) => c.id === tray.chamberId);
      if (prev) {
        prev.trayId = null;
        prev.state = 'idle';
        prev.progress = 0;
        prev.doorOpen = 1;
      }
    }
    tray.state = 'archived';
    tray.chamberId = null;
    const archivedCount = this.state.trays.filter((t) => t.state === 'archived').length;
    if (archivedCount === this.state.trays.length) {
      this.state.levelComplete = true;
      const lvl = this.state.level;
      if (!this.progress.completedLevels.includes(lvl)) {
        this.progress.completedLevels.push(lvl);
      }
      const prevBest = this.progress.bestCycles[lvl];
      if (prevBest === undefined || this.state.cycles < prevBest) {
        this.progress.bestCycles[lvl] = this.state.cycles;
      }
      if (lvl >= this.progress.unlockedLevel && lvl < MAX_LEVEL) {
        this.progress.unlockedLevel = lvl + 1;
      }
      this.saveProgress();
      this.setMode('victory');

      if (lvl === 1) {
        this.state.statusMessage =
          'Level 1 Tutorial Complete! Press [N] to advance to Level 2 (Full Conservatory + Spore Drift) or [R] to replay.';
      } else {
        this.state.statusMessage =
          `Batch ${lvl} Complete! Saved progress. Press [N] for next batch or [R] to replay.`;
      }
    } else {
      this.state.statusMessage = `Archived ${tray.name}. ${this.state.trays.length - archivedCount} remaining.`;
    }
    this.syncHud();
  }

  getSelectedChamber() {
    return (
      this.state.chambers.find((c) => c.id === this.state.selectedChamberId) ||
      this.state.chambers[0]
    );
  }

  selectChamber(chamberId) {
    const ch = this.state.chambers.find((c) => c.id === chamberId);
    if (!ch) return;
    this.state.selectedChamberId = ch.id;
    this.state.statusMessage = `Selected ${ch.label} — Valve: ${ch.valve.open ? 'OPEN' : 'CLOSED'} · Align: ${ch.alignment.aligned ? 'ALIGNED' : 'OFFSET'} · ${Math.round(ch.pressure)} kPa`;
    this.syncHud();
  }

  adjustChamberPressure(delta) {
    const ch = this.getSelectedChamber();
    if (!ch) return;
    if (ch.state === 'sterilizing') {
      this.state.statusMessage = `${ch.label} is locked during sterilization — pressure cannot be adjusted.`;
      this.syncHud();
      return;
    }
    const next = Math.max(101, Math.min(208, ch.targetPressure + delta));
    if (next === ch.targetPressure) {
      this.state.statusMessage = `${ch.label} target pressure already at safe limit (${Math.round(ch.targetPressure)} kPa).`;
    } else {
      ch.targetPressure = next;
      const tray = ch.trayId ? this.state.trays.find((t) => t.id === ch.trayId) : null;
      const bandHint = tray ? ` (safe: ${tray.safeMinKpa}–${tray.safeMaxKpa} kPa)` : '';
      this.state.statusMessage = `${ch.label} target pressure set to ${Math.round(ch.targetPressure)} kPa${bandHint}.`;
    }
    this.syncHud();
  }

  validateChamberConfig(chamber, tray) {
    if (!chamber || !tray) {
      return { valid: false, reason: 'Load a sealed flora tray first.' };
    }
    if (!chamber.valve.open) {
      return { valid: false, reason: `${chamber.label} valve is CLOSED — press [V] to open.` };
    }
    if (!chamber.alignment.aligned) {
      return { valid: false, reason: `${chamber.label} tray is OFFSET — press [A] to align.` };
    }
    if (chamber.targetPressure < tray.safeMinKpa) {
      return {
        valid: false,
        reason: `Under-pressure (${Math.round(chamber.targetPressure)} kPa) — ${tray.name} needs ${tray.safeMinKpa}–${tray.safeMaxKpa} kPa.`,
      };
    }
    if (chamber.targetPressure > tray.safeMaxKpa) {
      return {
        valid: false,
        reason: `Over-pressure (${Math.round(chamber.targetPressure)} kPa) — ${tray.name} needs ${tray.safeMinKpa}–${tray.safeMaxKpa} kPa.`,
      };
    }
    return { valid: true, reason: null };
  }

  cycleChamber(chamber) {
    if (!chamber) return false;
    if (!chamber.trayId) {
      chamber.errorFlash = 1.0;
      this.state.statusMessage = `${chamber.label} is empty — load a sealed flora tray first.`;
      this.syncHud();
      return false;
    }
    if (chamber.state === 'sterilizing') {
      this.state.statusMessage = `${chamber.label} is already sterilizing.`;
      this.syncHud();
      return false;
    }
    if (chamber.state === 'complete') {
      const sterileTray = this.state.trays.find((t) => t.id === chamber.trayId);
      if (sterileTray && sterileTray.state === 'sterile') {
        this.archiveTray(sterileTray);
        return true;
      }
    }
    const trayInChamber = this.state.trays.find((t) => t.id === chamber.trayId);
    const check = this.validateChamberConfig(chamber, trayInChamber);
    if (!check.valid) {
      chamber.errorFlash = 1.25;
      chamber.state = 'contaminated';
      if (trayInChamber) {
        trayInChamber.state = 'contaminated';
        trayInChamber.spores = Math.max(trayInChamber.spores, 4);
      }
      this.registerFault(`Invalid config: ${check.reason}`);
      return false;
    }
    chamber.state = 'sterilizing';
    chamber.progress = 0;
    chamber.duration = trayInChamber ? trayInChamber.cycleDuration : 4.0;
    chamber.doorOpen = 0;
    if (chamber.valve) {
      chamber.valve.lockTimer = 1.2; // brief temporary valve lock on activation
    }
    this.state.cycles += 1;
    this.state.statusMessage = `${chamber.label} sealed. Sterilizing ${trayInChamber ? trayInChamber.name : 'specimen'}...`;
    this.syncHud();
    return true;
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const key = e.key.toLowerCase();
      const idx = this.state.chambers.findIndex((c) => c.id === this.state.selectedChamberId);
      const current = this.getSelectedChamber();

      if (key === '1' || key === '2' || key === '3') {
        const target = this.state.chambers[Number(key) - 1];
        if (target) this.selectChamber(target.id);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = (idx - 1 + this.state.chambers.length) % this.state.chambers.length;
        this.selectChamber(this.state.chambers[prevIdx].id);
      } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
        e.preventDefault();
        const nextIdx = (idx + 1) % this.state.chambers.length;
        this.selectChamber(this.state.chambers[nextIdx].id);
      } else if (key === 'v' && current) {
        if (!current.valve.toggle()) {
          this.state.statusMessage = `${current.label} valve is temporarily LOCKED (${current.valve.lockTimer.toFixed(1)}s).`;
        } else {
          this.state.statusMessage = `${current.label} pressure valve ${current.valve.open ? 'OPEN' : 'CLOSED'}.`;
        }
        this.syncHud();
      } else if (key === 'g') {
        this.state.isolationGateOpen = !this.state.isolationGateOpen;
        this.state.isolationGateTimer = this.state.isolationGateOpen ? 0 : 5.0;
        this.state.statusMessage = this.state.isolationGateOpen
          ? 'Contamination Isolation Gate OPEN.'
          : 'Contamination Isolation Gate SEALED for 5s — blocking spore drift!';
        this.syncHud();
      } else if (key === 'a' && current) {
        current.alignment.toggle();
        this.state.statusMessage = `${current.label} alignment set to ${current.alignment.aligned ? 'ALIGNED' : 'OFFSET'}.`;
        this.syncHud();
      } else if (e.key === 'ArrowUp' || e.key === '+' || e.key === '=') {
        e.preventDefault();
        this.adjustChamberPressure(10);
      } else if (e.key === 'ArrowDown' || e.key === '-') {
        e.preventDefault();
        this.adjustChamberPressure(-10);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (current && current.trayId) {
          this.cycleChamber(current);
        } else {
          this.sealAndCycleAll();
        }
      } else if (key === 'r') {
        this.reset();
      } else if (key === 'n' && this.state.levelComplete) {
        this.nextLevel();
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      const pt = this.toWorldPoint(e.clientX, e.clientY);
      const tray = this.hitTray(pt);
      if (tray) {
        // Clicking a sterile tray archives it immediately
        if (tray.state === 'sterile') {
          this.archiveTray(tray);
          return;
        }
        // Prevent dragging a tray inside an actively sterilizing chamber
        if (tray.chamberId) {
          const chamber = this.state.chambers.find((c) => c.id === tray.chamberId);
          if (chamber && chamber.state === 'sterilizing') return;
        }
        this.state.dragTrayId = tray.id;
        this.state.selectedTrayId = tray.id;
        this.state.dragOffsetX = pt.x - tray.x;
        this.state.dragOffsetY = pt.y - tray.y;
        this.canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Check interactive pressure valves first
      for (const ch of this.state.chambers) {
        if (ch.valve && ch.valve.contains(pt.x, pt.y)) {
          ch.valve.toggle();
          this.state.statusMessage = `${ch.label} pressure valve ${ch.valve.open ? 'OPEN' : 'CLOSED'}.`;
          this.syncHud();
          return;
        }
        if (ch.alignment && ch.alignment.contains(pt.x, pt.y)) {
          ch.alignment.toggle();
          this.state.statusMessage = `${ch.label} tray alignment set to ${ch.alignment.aligned ? 'ALIGNED' : 'OFFSET'}.`;
          this.syncHud();
          return;
        }
      }

      // Clicking a loaded or contaminated chamber starts its sterilization cycle
      const chamber = this.hitChamber(pt);
      if (chamber && (chamber.state === 'loaded' || chamber.state === 'contaminated') && chamber.trayId) {
        const trayInChamber = this.state.trays.find((t) => t.id === chamber.trayId);
        if (!chamber.valve.open || !chamber.alignment.aligned) {
          chamber.state = 'contaminated';
          if (trayInChamber) {
            trayInChamber.state = 'contaminated';
            trayInChamber.spores = Math.max(trayInChamber.spores, 4);
          }
          this.state.statusMessage = `${chamber.label} fault! Open valve and align tray before sterilizing.`;
          this.syncHud();
          return;
        }
        chamber.state = 'sterilizing';
        chamber.progress = 0;
        chamber.duration = trayInChamber ? trayInChamber.cycleDuration : 4.0;
        chamber.doorOpen = 0;
        this.state.cycles += 1;
        this.state.statusMessage = `${chamber.label} sealed. Sterilizing ${trayInChamber ? trayInChamber.name : 'specimen'}...`;
        this.syncHud();
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const pt = this.toWorldPoint(e.clientX, e.clientY);
      const tray = this.hitTray(pt);
      const chamber = this.hitChamber(pt);
      this.state.hoverTrayId = tray ? tray.id : null;
      this.state.hoverChamberId = chamber ? chamber.id : null;

      if (this.state.dragTrayId) {
        const dragged = this.state.trays.find((t) => t.id === this.state.dragTrayId);
        if (dragged) {
          dragged.x = pt.x - this.state.dragOffsetX;
          dragged.y = pt.y - this.state.dragOffsetY;
        }
      }
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.state.dragTrayId) return;
      const dragged = this.state.trays.find((t) => t.id === this.state.dragTrayId);
      const pt = this.toWorldPoint(e.clientX, e.clientY);
      this.state.dragTrayId = null;

      if (!dragged) return;

      const targetChamber = this.hitChamber(pt);
      if (targetChamber && !targetChamber.trayId && targetChamber.state === 'idle') {
        // Detach from any previous chamber
        if (dragged.chamberId) {
          const prev = this.state.chambers.find((c) => c.id === dragged.chamberId);
          if (prev) {
            prev.trayId = null;
            prev.state = 'idle';
          }
        }
        targetChamber.trayId = dragged.id;
        targetChamber.state = 'loaded';
        dragged.chamberId = targetChamber.id;
        dragged.state = 'in_chamber';
        dragged.x = targetChamber.x + (targetChamber.w - dragged.w) / 2;
        dragged.y = targetChamber.y + 82;
        this.state.statusMessage = `Loaded ${dragged.name} into ${targetChamber.label}. Press Seal & Cycle or click the chamber.`;
      } else {
        // Return tray to home slot
        if (dragged.chamberId) {
          const prev = this.state.chambers.find((c) => c.id === dragged.chamberId);
          if (prev) {
            prev.trayId = null;
            prev.state = 'idle';
          }
          dragged.chamberId = null;
        }
        dragged.state = 'raw';
        dragged.x = dragged.homeX;
        dragged.y = dragged.homeY;
      }

      this.syncHud();
    });
  }
}
