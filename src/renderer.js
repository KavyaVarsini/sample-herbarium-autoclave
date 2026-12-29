import { LAYOUT, PALETTE, WORLD } from './config.js';

/**
 * Pure HTML5 Canvas 2D renderer for the Herbarium Autoclave conservatory.
 */
export function renderScene(ctx, state, viewport) {
  const { scale, offsetX, offsetY, width, height } = viewport;

  // Clear full physical viewport with seamless conservatory backdrop gradient
  ctx.save();
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#182e28');
  bgGrad.addColorStop(0.65, '#12221d');
  bgGrad.addColorStop(1, '#0c1613');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Enter virtual 1280x720 coordinate space
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  drawConservatoryBackground(ctx, state.time);
  drawPressurePipes(ctx, state);
  drawPressedFloraCabinets(ctx);
  drawControlPanel(ctx, state);
  drawStoneBench(ctx);
  drawArchiveShelf(ctx, state);
  drawChambers(ctx, state);
  drawIntakeSlotGuides(ctx);

  // Subtle contamination isolation gate barrier when sealed [G]
  if (state.isolationGateOpen === false) {
    ctx.save();
    ctx.fillStyle = 'rgba(77, 154, 134, 0.12)';
    ctx.strokeStyle = 'rgba(118, 212, 159, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    roundRect(ctx, 172, 526, 738, 120, 12);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.clean;
    ctx.font = '700 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    const rem = Math.max(0, state.isolationGateTimer || 0).toFixed(1);
    ctx.fillText(`ISOLATION GATE SEALED (${rem}s)`, 902, 518);
    ctx.restore();
  }

  // Draw trays in layering order (non-dragged first, dragged on top)
  const sortedTrays = [...state.trays].sort((a, b) => {
    if (a.id === state.dragTrayId) return 1;
    if (b.id === state.dragTrayId) return -1;
    return 0;
  });

  for (const tray of sortedTrays) {
    if (tray.state === 'archived') continue;
    const isSelected = tray.id === state.selectedTrayId;
    const isHovered = tray.id === state.hoverTrayId;
    drawFloraTray(ctx, tray, state.time, isSelected, isHovered);
  }

  drawSporeHazards(ctx, state);
  drawParticles(ctx, state.particles);

  ctx.restore();
}

function drawConservatoryBackground(ctx, time) {
  // Sky gradient seen through glasshouse panes
  const sky = ctx.createLinearGradient(0, 0, 0, LAYOUT.benchY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  // Warm diffused sunbeams
  ctx.save();
  const beamShift = Math.sin(time * 0.25) * 18;
  const beams = [
    { x: 260 + beamShift, w: 190 },
    { x: 640 - beamShift * 0.6, w: 220 },
    { x: 1000 + beamShift * 0.4, w: 170 },
  ];
  for (const b of beams) {
    const grad = ctx.createLinearGradient(b.x, 0, b.x - 140, LAYOUT.benchY);
    grad.addColorStop(0, 'rgba(242, 232, 188, 0.14)');
    grad.addColorStop(1, 'rgba(242, 232, 188, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x, 0);
    ctx.lineTo(b.x + b.w, 0);
    ctx.lineTo(b.x + b.w - 180, LAYOUT.benchY);
    ctx.lineTo(b.x - 180, LAYOUT.benchY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Arched Victorian glass panes & ironwork mullions
  ctx.save();
  ctx.strokeStyle = PALETTE.ironwork;
  ctx.lineWidth = 8;

  // Vertical mullions
  for (let x = 80; x <= WORLD.width - 80; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, LAYOUT.benchY);
    ctx.stroke();

    // Subtle specular highlight along ironwork
    ctx.strokeStyle = PALETTE.ironHighlight;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 3, 0);
    ctx.lineTo(x + 3, LAYOUT.benchY);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.ironwork;
    ctx.lineWidth = 8;
  }

  // Horizontal transoms
  for (const y of [115, 225, 340]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD.width, y);
    ctx.stroke();
  }

  // Curved glass roof arch silhouette
  ctx.strokeStyle = PALETTE.ironwork;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.quadraticCurveTo(WORLD.width / 2, -45, WORLD.width, 175);
  ctx.stroke();
  ctx.restore();

  // Hanging botanical silhouettes (framing the conservatory)
  drawHangingVine(ctx, 130, 88, 135, time);
  drawHangingVine(ctx, 1150, 96, 150, time + 1.4);
  drawHangingVine(ctx, 1085, 78, 95, time + 2.6);
  drawHangingVine(ctx, 225, 82, 92, time + 0.8);

  // Subtle diagonal glass reflections on conservatory walls
  ctx.save();
  ctx.fillStyle = 'rgba(220, 245, 236, 0.045)';
  const panes = [110, 430, 750, 1070];
  for (const px of panes) {
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px + 55, 0);
    ctx.lineTo(px - 45, LAYOUT.benchY);
    ctx.lineTo(px - 100, LAYOUT.benchY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPressurePipes(ctx, state) {
  ctx.save();
  const isPressurized = state.chambers.some((c) => c.state === 'sterilizing');

  // Overhead horizontal brass steam manifold
  const pipeY = 212;
  const pipeGrad = ctx.createLinearGradient(0, pipeY - 7, 0, pipeY + 7);
  pipeGrad.addColorStop(0, '#f0d592');
  pipeGrad.addColorStop(0.5, PALETTE.brassMid);
  pipeGrad.addColorStop(1, '#5e461d');
  ctx.fillStyle = pipeGrad;
  ctx.fillRect(195, pipeY - 6, 895, 12);

  // Animated directional flow chevrons (FLOOD = right, EBB = left)
  const isFlood = state.tidePhase !== 'ebb';
  const dir = isFlood ? 1 : -1;
  const spacing = 64;
  const offset = ((state.time * 42 * dir) % spacing + spacing) % spacing;
  ctx.save();
  ctx.strokeStyle = state.tideReversalWarning
    ? 'rgba(212, 106, 94, 0.92)'
    : isFlood
      ? 'rgba(118, 212, 159, 0.85)'
      : 'rgba(242, 180, 92, 0.85)';
  ctx.lineWidth = 2;
  for (let x = 215 + offset; x < 1070; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x - dir * 5, pipeY - 4);
    ctx.lineTo(x + dir * 4, pipeY);
    ctx.lineTo(x - dir * 5, pipeY + 4);
    ctx.stroke();
  }
  ctx.restore();

  // Vertical drop pipes feeding each autoclave chamber
  for (const c of state.chambers) {
    const cx = c.x + c.w / 2;
    ctx.fillStyle = PALETTE.brassMid;
    ctx.fillRect(cx - 5, pipeY + 4, 10, c.y - pipeY - 2);
    // Flange collars
    ctx.fillStyle = PALETTE.brassLight;
    ctx.fillRect(cx - 9, pipeY + 14, 18, 5);
    ctx.fillRect(cx - 9, c.y - 6, 18, 6);

    // Valve wheel (interactive)
    const v = c.valve;
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.rotation);
    ctx.strokeStyle =
      v.lockTimer > 0
        ? PALETTE.brassLight
        : v.open
          ? isPressurized
            ? PALETTE.active
            : PALETTE.clean
          : PALETTE.danger;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, v.radius - 1, 0, Math.PI * 2);
    ctx.stroke();
    if (v.lockTimer > 0) {
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, v.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Spokes
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-v.radius + 2, 0);
    ctx.lineTo(v.radius - 2, 0);
    ctx.moveTo(0, -v.radius + 2);
    ctx.lineTo(0, v.radius - 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(cx + 4, v.y - 2, 6, 4);
  }
  ctx.restore();
}

function drawPressedFloraCabinets(ctx) {
  const cabinets = [
    { x: 24, y: 248, w: 158, h: 210, title: 'FLORA I' },
    { x: 1098, y: 248, w: 158, h: 210, title: 'FLORA II' },
  ];

  for (const cab of cabinets) {
    ctx.save();
    // Wooden Victorian cabinet frame
    ctx.fillStyle = '#2b241d';
    ctx.strokeStyle = PALETTE.brassMid;
    ctx.lineWidth = 2;
    roundRect(ctx, cab.x, cab.y, cab.w, cab.h, 8);
    ctx.fill();
    ctx.stroke();

    // Header plaque
    ctx.fillStyle = PALETTE.brassLight;
    ctx.font = '700 10px "Georgia", serif';
    ctx.textAlign = 'center';
    ctx.fillText(cab.title, cab.x + cab.w / 2, cab.y + 19);

    // Specimen drawers with glass fronts and pressed leaf silhouettes
    for (let row = 0; row < 3; row++) {
      const dy = cab.y + 30 + row * 56;
      ctx.fillStyle = 'rgba(235, 224, 198, 0.14)';
      ctx.strokeStyle = 'rgba(196, 173, 118, 0.45)';
      ctx.lineWidth = 1;
      roundRect(ctx, cab.x + 12, dy, cab.w - 24, 46, 4);
      ctx.fill();
      ctx.stroke();

      // Brass drawer pull
      ctx.fillStyle = PALETTE.brassMid;
      roundRect(ctx, cab.x + cab.w / 2 - 14, dy + 36, 28, 4, 2);
      ctx.fill();

      // Pressed botanical silhouette
      ctx.fillStyle = row === 1 ? 'rgba(168, 207, 99, 0.35)' : 'rgba(94, 199, 143, 0.35)';
      ctx.beginPath();
      ctx.ellipse(cab.x + 48, dy + 22, 16, 6, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cab.x + 104, dy + 20, 14, 5, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawControlPanel(ctx, state) {
  const px = 28;
  const py = 524;
  const pw = 128;
  const ph = 114;
  const activeCount = state.chambers.filter((c) => c.state === 'sterilizing').length;

  ctx.save();
  ctx.fillStyle = '#1a2521';
  ctx.strokeStyle = PALETTE.brassMid;
  ctx.lineWidth = 2;
  roundRect(ctx, px, py, pw, ph, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.brassLight;
  ctx.font = '700 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MANIFOLD CTRL', px + pw / 2, py + 18);

  // Three status lamps corresponding to Chambers A, B, C
  state.chambers.forEach((c, i) => {
    const lx = px + 30 + i * 34;
    const ly = py + 44;
    let color = '#465952';
    if (c.state === 'loaded') color = PALETTE.danger;
    if (c.state === 'sterilizing') color = PALETTE.active;
    if (c.state === 'complete') color = PALETTE.clean;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lx, ly, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Mini analog gauge readout & current tide phase
  const isFlood = state.tidePhase !== 'ebb';
  ctx.fillStyle = isFlood ? PALETTE.clean : PALETTE.active;
  ctx.font = '700 10px "Segoe UI", sans-serif';
  ctx.fillText(isFlood ? 'FLOOD →' : '← EBB', px + pw / 2, py + 72);

  ctx.fillStyle = 'rgba(240, 232, 213, 0.72)';
  ctx.font = '600 10px "Segoe UI", sans-serif';
  ctx.fillText(
    activeCount > 0 ? `ACTIVE: ${activeCount}` : 'STANDBY',
    px + pw / 2,
    py + 88
  );
  ctx.fillStyle = 'rgba(166, 185, 176, 0.65)';
  ctx.font = '9px "Segoe UI", sans-serif';
  const buf = state.bufferPressure !== undefined ? Math.round(state.bufferPressure) : 140;
  ctx.fillText(`BUF: ${buf} kPa`, px + pw / 2, py + 102);
  ctx.restore();
}

function drawHangingVine(ctx, startX, startY, length, time) {
  ctx.save();
  const sway = Math.sin(time * 0.9 + startX) * 6;
  ctx.strokeStyle = 'rgba(22, 46, 36, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(startX + sway * 0.5, startY + length * 0.5, startX + sway, startY + length);
  ctx.stroke();

  const leafCount = 5;
  for (let i = 1; i <= leafCount; i++) {
    const t = i / (leafCount + 0.5);
    const lx = startX + sway * t * t;
    const ly = startY + length * t;
    const side = i % 2 === 0 ? 1 : -1;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(46, 98, 76, 0.65)' : 'rgba(68, 128, 98, 0.55)';
    ctx.beginPath();
    ctx.ellipse(lx + side * 12, ly, 12, 6, side * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStoneBench(ctx) {
  // Workbench top surface
  const topGrad = ctx.createLinearGradient(0, LAYOUT.benchY, 0, LAYOUT.benchY + 260);
  topGrad.addColorStop(0, PALETTE.stoneTop);
  topGrad.addColorStop(0.28, '#232c27');
  topGrad.addColorStop(1, PALETTE.stoneFront);
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, LAYOUT.benchY, WORLD.width, WORLD.height - LAYOUT.benchY);

  // Brass-edged front bevel line
  ctx.strokeStyle = PALETTE.stoneEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, LAYOUT.benchY);
  ctx.lineTo(WORLD.width, LAYOUT.benchY);
  ctx.stroke();

  // Subtle tile grid on workbench
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < WORLD.width; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, LAYOUT.benchY);
    ctx.lineTo(x - 36, WORLD.height);
    ctx.stroke();
  }
}

function drawIntakeSlotGuides(ctx) {
  ctx.save();
  for (const slot of LAYOUT.intakeSlots) {
    ctx.fillStyle = 'rgba(10, 18, 15, 0.28)';
    ctx.strokeStyle = 'rgba(196, 173, 118, 0.22)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 10);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240, 232, 213, 0.55)';
  ctx.font = '600 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SEALED FLORA TRAYS', LAYOUT.intakeSlots[0].x, LAYOUT.intakeSlots[0].y - 12);
  ctx.restore();
}

function drawArchiveShelf(ctx, state) {
  const shelf = LAYOUT.archiveShelf;
  ctx.save();
  ctx.fillStyle = 'rgba(16, 30, 25, 0.72)';
  ctx.strokeStyle = PALETTE.brassMid;
  ctx.lineWidth = 2;
  roundRect(ctx, shelf.x, shelf.y, shelf.w, shelf.h, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.brassLight;
  ctx.font = '600 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HERBARIUM ARCHIVE', shelf.x + shelf.w / 2, shelf.y + 24);

  const archived = state.trays.filter((t) => t.state === 'archived');
  ctx.fillStyle = 'rgba(240, 232, 213, 0.75)';
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText(
    `${archived.length} / ${state.trays.length} Preserved`,
    shelf.x + shelf.w / 2,
    shelf.y + 44
  );

  // Small specimen seals inside the archive shelf
  archived.forEach((tray, idx) => {
    const cx = shelf.x + 36 + idx * 50;
    const cy = shelf.y + 82;
    ctx.fillStyle = tray.color;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.clean;
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  ctx.restore();
}

function drawChambers(ctx, state) {
  for (const chamber of state.chambers) {
    const isHovered = chamber.id === state.hoverChamberId;
    const isSelected = chamber.id === state.selectedChamberId;
    ctx.save();

    // Subtle selection halo behind active chamber
    if (isSelected) {
      ctx.strokeStyle = 'rgba(231, 202, 132, 0.5)';
      ctx.lineWidth = 4;
      roundRect(ctx, chamber.x - 5, chamber.y - 5, chamber.w + 10, chamber.h + 10, 22);
      ctx.stroke();
    }

    // Error flash ring for invalid configuration / unsafe pressure
    if (chamber.errorFlash && chamber.errorFlash > 0) {
      ctx.strokeStyle = `rgba(212, 106, 94, ${Math.min(1, chamber.errorFlash)})`;
      ctx.lineWidth = 5;
      roundRect(ctx, chamber.x - 8, chamber.y - 8, chamber.w + 16, chamber.h + 16, 24);
      ctx.stroke();
    }

    // Base shadow on bench
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    roundRect(ctx, chamber.x + 6, chamber.y + chamber.h - 14, chamber.w - 12, 24, 12);
    ctx.fill();

    // Outer brass & iron body
    const bodyGrad = ctx.createLinearGradient(chamber.x, chamber.y, chamber.x, chamber.y + chamber.h);
    bodyGrad.addColorStop(0, '#3a4b44');
    bodyGrad.addColorStop(0.5, '#26342f');
    bodyGrad.addColorStop(1, '#1b2622');
    ctx.fillStyle = bodyGrad;
    roundRect(ctx, chamber.x, chamber.y, chamber.w, chamber.h, 18);
    ctx.fill();

    ctx.strokeStyle = isHovered ? PALETTE.brassLight : PALETTE.brassMid;
    ctx.lineWidth = isHovered ? 3.5 : 2.5;
    ctx.stroke();

    // Inner recessed sterilization bay
    const bayX = chamber.x + 18;
    const bayY = chamber.y + 48;
    const bayW = chamber.w - 36;
    const bayH = chamber.h - 72;
    ctx.fillStyle = chamber.state === 'sterilizing' ? '#3d2c1b' : '#131d19';
    roundRect(ctx, bayX, bayY, bayW, bayH, 10);
    ctx.fill();

    // Heating coils when sterilizing + soft radial glow
    if (chamber.state === 'sterilizing') {
      const pulse = 0.65 + Math.sin(state.time * 10) * 0.25;
      const glow = ctx.createRadialGradient(
        bayX + bayW / 2,
        bayY + bayH / 2,
        12,
        bayX + bayW / 2,
        bayY + bayH / 2,
        bayW * 0.6
      );
      glow.addColorStop(0, `rgba(242, 180, 92, ${0.2 * pulse})`);
      glow.addColorStop(1, 'rgba(242, 180, 92, 0)');
      ctx.fillStyle = glow;
      roundRect(ctx, bayX, bayY, bayW, bayH, 10);
      ctx.fill();

      ctx.strokeStyle = `rgba(242, 180, 92, ${pulse})`;
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const cy = bayY + bayH - 12 - i * 8;
        ctx.beginPath();
        ctx.moveTo(bayX + 16, cy);
        ctx.lineTo(bayX + bayW - 16, cy);
        ctx.stroke();
      }
    } else if (chamber.state === 'complete') {
      const cleanGlow = ctx.createRadialGradient(
        bayX + bayW / 2,
        bayY + bayH / 2,
        10,
        bayX + bayW / 2,
        bayY + bayH / 2,
        bayW * 0.55
      );
      cleanGlow.addColorStop(0, 'rgba(118, 212, 159, 0.22)');
      cleanGlow.addColorStop(1, 'rgba(118, 212, 159, 0)');
      ctx.fillStyle = cleanGlow;
      roundRect(ctx, bayX, bayY, bayW, bayH, 10);
      ctx.fill();
    }

    // Glass porthole door sheen when sealed
    if (chamber.doorOpen < 0.5) {
      ctx.fillStyle = 'rgba(180, 224, 210, 0.12)';
      roundRect(ctx, bayX, bayY, bayW, bayH, 10);
      ctx.fill();
    }

    // Top nameplate
    ctx.fillStyle = PALETTE.brassLight;
    ctx.font = '700 13px "Georgia", serif';
    ctx.textAlign = 'left';
    ctx.fillText(chamber.label, chamber.x + 18, chamber.y + 28);

    // Status LED indicator & visual state badge
    const visualState = chamber.getVisualState ? chamber.getVisualState() : 'inactive';
    let ledColor = '#5e736b';
    if (chamber.state === 'loaded') ledColor = PALETTE.brassLight;
    if (visualState === 'processing') ledColor = PALETTE.active;
    if (visualState === 'sterilized') ledColor = PALETTE.clean;
    if (visualState === 'contaminated') ledColor = PALETTE.danger;

    ctx.fillStyle = ledColor;
    ctx.beginPath();
    ctx.arc(chamber.x + chamber.w - 24, chamber.y + 24, 6, 0, Math.PI * 2);
    ctx.fill();

    // Interactive alignment control below chamber
    if (chamber.alignment) {
      const a = chamber.alignment;
      ctx.fillStyle = a.aligned ? 'rgba(118, 212, 159, 0.22)' : 'rgba(212, 106, 94, 0.25)';
      ctx.strokeStyle = a.aligned ? PALETTE.clean : PALETTE.danger;
      ctx.lineWidth = 1.5;
      roundRect(ctx, a.x, a.y, a.w, a.h, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.parchment;
      ctx.font = '600 9px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(a.aligned ? 'ALIGNED' : 'OFFSET', a.x + a.w / 2, a.y + 12.5);
    }

    // Visual state label right of alignment control
    ctx.fillStyle = ledColor;
    ctx.font = '600 9px "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(
      visualState.toUpperCase(),
      chamber.x + chamber.w - 18,
      chamber.y + chamber.h + 22
    );

    // Analog pressure gauge mini-dial
    const gx = chamber.x + chamber.w - 50;
    const gy = chamber.y + 24;
    ctx.fillStyle = '#efe6d0';
    ctx.beginPath();
    ctx.arc(gx, gy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const angle = -Math.PI * 0.75 + Math.min(1, (chamber.pressure - 101) / 110) * Math.PI * 1.5;
    ctx.strokeStyle = '#9c3b32';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(angle) * 7, gy + Math.sin(angle) * 7);
    ctx.stroke();

    // Progress bar while sterilizing
    if (chamber.state === 'sterilizing' || chamber.state === 'complete') {
      const barX = bayX + 8;
      const barY = bayY + bayH + 8;
      const barW = bayW - 16;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      roundRect(ctx, barX, barY, barW, 7, 3.5);
      ctx.fill();
      ctx.fillStyle = chamber.state === 'complete' ? PALETTE.clean : PALETTE.active;
      roundRect(ctx, barX, barY, Math.max(4, barW * chamber.progress), 7, 3.5);
      ctx.fill();
    }

    // Small helper text inside empty chamber, or safe pressure band when loaded
    if (!chamber.trayId) {
      ctx.fillStyle = 'rgba(240, 232, 213, 0.35)';
      ctx.font = '12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Drop Tray Here', bayX + bayW / 2, bayY + bayH / 2 + 4);
    } else {
      const tray = state.trays.find((t) => t.id === chamber.trayId);
      if (tray) {
        const inBand =
          chamber.targetPressure >= tray.safeMinKpa &&
          chamber.targetPressure <= tray.safeMaxKpa;
        ctx.fillStyle = inBand ? PALETTE.clean : PALETTE.danger;
        ctx.font = '600 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `SET ${Math.round(chamber.targetPressure)} kPa · SAFE ${tray.safeMinKpa}–${tray.safeMaxKpa}`,
          bayX + bayW / 2,
          bayY + 18
        );
      }
    }

    ctx.restore();
  }
}

function drawFloraTray(ctx, tray, time, isSelected, isHovered) {
  ctx.save();

  // Tray shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  roundRect(ctx, tray.x + 4, tray.y + 8, tray.w, tray.h, 12);
  ctx.fill();

  // Brass tray rim
  ctx.fillStyle = '#25332d';
  roundRect(ctx, tray.x, tray.y, tray.w, tray.h, 12);
  ctx.fill();

  let borderColor = PALETTE.brassMid;
  if (tray.state === 'sterile') borderColor = PALETTE.clean;
  if (isSelected || isHovered) borderColor = PALETTE.brassLight;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = isSelected ? 3 : 2;
  ctx.stroke();

  // Sealed glass lid tint + subtle diagonal glass specular sheen
  ctx.fillStyle =
    tray.state === 'sterile'
      ? 'rgba(118, 212, 159, 0.14)'
      : 'rgba(205, 232, 222, 0.08)';
  roundRect(ctx, tray.x + 6, tray.y + 6, tray.w - 12, tray.h - 12, 8);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(tray.x + 18, tray.y + 12);
  ctx.lineTo(tray.x + 38, tray.y + 12);
  ctx.stroke();
  ctx.restore();

  // Specimen botanical illustration
  const cx = tray.x + tray.w / 2;
  const cy = tray.y + tray.h / 2 - 4;
  ctx.fillStyle = tray.color;
  ctx.strokeStyle = tray.accent;
  ctx.lineWidth = 2;

  if (tray.specimenId === 'fern') {
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(cx + i * 11, cy - Math.abs(i) * 2, 7, 14, i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tray.specimenId === 'orchid') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 14, cy + Math.sin(a) * 10, 9, 6, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2d98d';
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (tray.specimenId === 'moss') {
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(cx + i * 12, cy + (i % 2 === 0 ? 2 : -4), 11, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Spore / mushroom cap
    ctx.fillStyle = '#d7cfc0';
    ctx.fillRect(cx - 5, cy, 10, 16);
    ctx.fillStyle = tray.color;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 20, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Contamination spore dots for raw trays
  if (tray.state === 'raw' || (tray.state === 'in_chamber' && tray.spores > 0)) {
    ctx.fillStyle = 'rgba(212, 106, 94, 0.85)';
    for (let i = 0; i < tray.spores; i++) {
      const ox = Math.sin(time * 2 + i * 2.2) * 3;
      const oy = Math.cos(time * 1.7 + i * 1.9) * 2;
      ctx.beginPath();
      ctx.arc(tray.x + 24 + i * 18 + ox, tray.y + 20 + (i % 2) * 10 + oy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Label
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '600 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(tray.name, cx, tray.y + tray.h - 12);

  // Status dot on corner
  ctx.fillStyle = tray.state === 'sterile' ? PALETTE.clean : PALETTE.danger;
  ctx.beginPath();
  ctx.arc(tray.x + tray.w - 14, tray.y + 14, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSporeHazards(ctx, state) {
  if (!state.hazards || state.hazards.length === 0) return;
  ctx.save();
  for (const h of state.hazards) {
    const pulse = 0.8 + Math.sin(state.time * 5 + h.phase) * 0.2;
    const grad = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, h.r);
    grad.addColorStop(0, 'rgba(212, 106, 94, 0.55)');
    grad.addColorStop(1, 'rgba(212, 106, 94, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Inner floating spore specks
    ctx.fillStyle = 'rgba(242, 180, 92, 0.9)';
    for (let i = 0; i < 4; i++) {
      const a = state.time * 1.8 + h.phase + (i * Math.PI) / 2;
      const sx = h.x + Math.cos(a) * (h.r * 0.42);
      const sy = h.y + Math.sin(a) * (h.r * 0.35);
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  ctx.save();
  for (const p of particles) {
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.kind === 'steam' ? '#eef5f0' : '#d8ebe2';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
