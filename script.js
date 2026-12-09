"use strict";

/* ============================================================================
 * PROJECT G1736: HERBARIUM PANTOGRAPH
 * Object-Oriented HTML5 Canvas Botanical Strategy & Resource-Management Game
 * Classes:
 *   AudioManager, BotanicalEnvironment, Blueprint, PantographArm, Pantograph,
 *   BlueprintTracer, DrawingWall, CrystalPayload, BalanceBeam, ResourceManager,
 *   SporeSystem, LevelManager, HUDManager, GameManager
 * ============================================================================ */

const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;
const SAVE_STORAGE_KEY = "g1736_herbarium_pantograph_save_v1";

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function radToDeg(r) {
  return (r * 180) / Math.PI;
}

function degToRad(d) {
  return (d * Math.PI) / 180;
}

/* ============================================================================
 * 1. AudioManager
 * Synthesizes conservatory harp/pad ambience & all botanical/mechanical SFX
 * ============================================================================ */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
    this.muted = false;
    this.masterVol = 0.75;
    this.sfxVol = 0.85;
    this.ambientVol = 0.55;
    this.initialized = false;
    this.lastMoveSound = 0;
    this.lastWarnSound = 0;
    this.musicTimer = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._startBotanicalAmbience();
      this._applyVolumes();
      this.initialized = true;
    } catch (_) {
      this.initialized = false;
    }
  }

  _startBotanicalAmbience() {
    // Gentle conservatory drone pad
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 146.83; // D3
    g.gain.value = 0.032;
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start();

    // Soft pentatonic conservatory chime melody
    const notes = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    let step = 0;
    this.musicTimer = setInterval(() => {
      if (!this.initialized || this.muted || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const freq = notes[(step * 3 + (step % 2)) % notes.length];
      step++;
      const o = this.ctx.createOscillator();
      const ng = this.ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(freq, now);
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.035, now + 0.08);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
      o.connect(ng);
      ng.connect(this.ambientGain);
      o.start(now);
      o.stop(now + 1.65);
    }, 1850);
  }

  _applyVolumes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.03);
    this.ambientGain.gain.setTargetAtTime(this.ambientVol, now, 0.05);
  }

  setMuted(muted) {
    this.muted = muted;
    this._applyVolumes();
  }

  setVolumes({ master, sfx, ambient }) {
    if (typeof master === "number") this.masterVol = clamp(master, 0, 1);
    if (typeof sfx === "number") this.sfxVol = clamp(sfx, 0, 1);
    if (typeof ambient === "number") this.ambientVol = clamp(ambient, 0, 1);
    this._applyVolumes();
  }

  _playTone(freq, dur, type = "sine", gainVal = 0.16, freqEnd = null) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  playClick() {
    this.init();
    this._playTone(720, 0.055, "triangle", 0.14, 520);
  }

  playPantographMove() {
    const now = performance.now();
    if (now - this.lastMoveSound < 90) return;
    this.lastMoveSound = now;
    this._playTone(340, 0.03, "sine", 0.04, 300);
  }

  playMechanicalAdjust() {
    this.init();
    this._playTone(460, 0.06, "triangle", 0.12, 620);
  }

  playTracePoint(accurate = true) {
    this.init();
    if (accurate) {
      this._playTone(587.33, 0.12, "triangle", 0.17, 880);
    } else {
      this._playTone(230, 0.14, "sawtooth", 0.11, 180);
    }
  }

  playCrystalMove() {
    const now = performance.now();
    if (now - this.lastMoveSound < 110) return;
    this.lastMoveSound = now;
    this._playTone(980, 0.06, "sine", 0.045, 1120);
  }

  playCrystalWarning() {
    const now = performance.now();
    if (now - this.lastWarnSound < 700) return;
    this.lastWarnSound = now;
    this._playTone(880, 0.12, "triangle", 0.16, 660);
  }

  playSporeContamination() {
    this._playTone(190, 0.18, "sawtooth", 0.09, 130);
  }

  playResourceCollect() {
    this._playTone(659.25, 0.09, "sine", 0.16);
    setTimeout(() => this._playTone(987.77, 0.15, "sine", 0.18), 65);
  }

  playBlueprintComplete() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this._playTone(f, 0.22, "triangle", 0.17), idx * 70);
    });
  }

  playLevelComplete() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
      setTimeout(() => this._playTone(f, 0.3, "triangle", 0.2), idx * 90);
    });
  }

  playGameOver() {
    [349.23, 311.13, 277.18, 220.0].forEach((f, idx) => {
      setTimeout(() => this._playTone(f, 0.26, "sawtooth", 0.14), idx * 115);
    });
  }
}

/* ============================================================================
 * 2. BotanicalEnvironment
 * Renders vaulted glass conservatory, sunlight shafts, swaying vines & flora
 * ============================================================================ */
class BotanicalEnvironment {
  constructor() {
    this.time = 0;
    this.motes = [];
    for (let i = 0; i < 32; i++) {
      this.motes.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        r: 1 + Math.random() * 2.2,
        speed: 8 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  update(dt) {
    this.time += dt;
    for (const m of this.motes) {
      m.y -= m.speed * dt;
      m.x += Math.sin(this.time * 0.9 + m.phase) * 7 * dt;
      if (m.y < -10) {
        m.y = LOGICAL_HEIGHT + 10;
        m.x = Math.random() * LOGICAL_WIDTH;
      }
    }
  }

  draw(ctx, palette = {}, celebrationBloom = false) {
    const topC = palette.top || "#103224";
    const midC = palette.mid || "#245941";
    const botC = palette.bot || "#0d2118";

    // Conservatory glass backdrop
    const bg = ctx.createLinearGradient(0, -100, 0, LOGICAL_HEIGHT + 120);
    bg.addColorStop(0, topC);
    bg.addColorStop(0.55, midC);
    bg.addColorStop(1, botC);
    ctx.fillStyle = bg;
    ctx.fillRect(-400, -200, LOGICAL_WIDTH + 800, LOGICAL_HEIGHT + 400);

    // Arched Victorian conservatory iron trusses & glass panes
    ctx.save();
    ctx.strokeStyle = "rgba(182, 218, 194, 0.18)";
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const cx = 140 + i * 250;
      ctx.beginPath();
      ctx.moveTo(cx - 125, LOGICAL_HEIGHT);
      ctx.lineTo(cx - 125, 195);
      ctx.quadraticCurveTo(cx, 35, cx + 125, 195);
      ctx.lineTo(cx + 125, LOGICAL_HEIGHT);
      ctx.stroke();
    }

    // Horizontal glazing ribs
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(246, 240, 225, 0.08)";
    for (let y = 90; y < 560; y += 75) {
      ctx.beginPath();
      ctx.moveTo(-200, y);
      ctx.lineTo(LOGICAL_WIDTH + 200, y);
      ctx.stroke();
    }
    ctx.restore();

    // Diagonal golden sunlight beams streaming through conservatory roof
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const bx = 180 + i * 360;
      const beamGrad = ctx.createLinearGradient(bx, 0, bx + 240, 620);
      beamGrad.addColorStop(0, "rgba(255, 228, 145, 0.14)");
      beamGrad.addColorStop(0.7, "rgba(255, 218, 125, 0.04)");
      beamGrad.addColorStop(1, "rgba(255, 218, 125, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(bx, -50);
      ctx.lineTo(bx + 125, -50);
      ctx.lineTo(bx + 330, LOGICAL_HEIGHT);
      ctx.lineTo(bx + 150, LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Background hanging botanical ferns & swaying leaves
    this._drawHangingPlanter(ctx, 130, 52, 0.9);
    this._drawHangingPlanter(ctx, 1150, 56, 0.95);
    this._drawExoticFoliageCluster(ctx, 60, 585, 1);
    this._drawExoticFoliageCluster(ctx, 1220, 585, -1);

    // Warm mahogany workbench floor & drafting shelf
    const woodGrad = ctx.createLinearGradient(0, 595, 0, LOGICAL_HEIGHT + 80);
    woodGrad.addColorStop(0, "#68442c");
    woodGrad.addColorStop(0.35, "#4d311f");
    woodGrad.addColorStop(1, "#27180f");
    ctx.fillStyle = woodGrad;
    ctx.fillRect(-400, 598, LOGICAL_WIDTH + 800, 220);
    ctx.fillStyle = "rgba(255, 218, 125, 0.22)";
    ctx.fillRect(-400, 598, LOGICAL_WIDTH + 800, 3);

    // Sunlit golden dust motes
    ctx.save();
    for (const m of this.motes) {
      ctx.fillStyle = "rgba(255, 232, 165, 0.34)";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Grand Conservatory celebration flowers on victory
    if (celebrationBloom) {
      for (let i = 0; i < 16; i++) {
        const fx = 110 + ((i * 73) % 1060);
        const fy = 120 + Math.sin(this.time * 1.4 + i) * 14 + (i % 4) * 95;
        this._drawCelebrationBlossom(ctx, fx, fy, ["#f27da4", "#ffda7d", "#b597e8", "#68e1fd"][i % 4]);
      }
    }
  }

  _drawHangingPlanter(ctx, x, y, scale) {
    const sway = Math.sin(this.time * 1.2 + x * 0.01) * 0.06;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    ctx.scale(scale, scale);

    ctx.strokeStyle = "#d49e3a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -60);
    ctx.lineTo(0, 0);
    ctx.lineTo(-16, 22);
    ctx.moveTo(0, 0);
    ctx.lineTo(16, 22);
    ctx.stroke();

    // Pot
    ctx.fillStyle = "#8a5a3a";
    ctx.beginPath();
    ctx.moveTo(-20, 22);
    ctx.lineTo(20, 22);
    ctx.lineTo(14, 42);
    ctx.lineTo(-14, 42);
    ctx.closePath();
    ctx.fill();

    // Cascading fern fronds
    ctx.strokeStyle = "#3ca370";
    ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 4, 24);
      ctx.quadraticCurveTo(i * 12, 48, i * 16, 72 + Math.abs(i) * 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawExoticFoliageCluster(ctx, x, y, dir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    for (let i = 0; i < 5; i++) {
      const a = -1.2 + i * 0.35 + Math.sin(this.time * 1.1 + i) * 0.04;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? "#246b4b" : "#328a62";
      ctx.beginPath();
      ctx.ellipse(38, 0, 42, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawCelebrationBlossom(ctx, x, y, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.time * 0.5);
    ctx.fillStyle = color;
    for (let p = 0; p < 5; p++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(0, -10, 6, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ffda7d";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/* ============================================================================
 * 3. Blueprint
 * Defines the 10 botanical species and normalized miniature point curves
 * ============================================================================ */
class Blueprint {
  constructor(config) {
    this.id = config.id;
    this.species = config.species;
    this.targetScale = config.targetScale ?? 2.0;
    this.targetAngle = config.targetAngle ?? 0;
    this.petalColor = config.petalColor ?? "#f27da4";
    this.accentColor = config.accentColor ?? "#ffda7d";
    this.stemColor = "#4eb87d";
    this.points = Blueprint.buildSpeciesPoints(this.species);
  }

  static buildSpeciesPoints(species) {
    const pts = [];
    const addRing = (cx, cy, rx, ry, count, startAng = 0, section = "Crown") => {
      for (let i = 0; i < count; i++) {
        const a = startAng + (i / count) * Math.PI * 2;
        pts.push({ x: Math.round(cx + Math.cos(a) * rx), y: Math.round(cy + Math.sin(a) * ry), section });
      }
    };

    switch (species) {
      case "Rose":
        pts.push({ x: 0, y: 36, section: "Stem" }, { x: 0, y: 18, section: "Stem" }, { x: -16, y: 20, section: "Leaf" }, { x: 16, y: 16, section: "Leaf" });
        addRing(0, -8, 24, 22, 6, -Math.PI / 2, "Petals");
        break;
      case "Lily":
        pts.push({ x: 0, y: 36, section: "Stem" }, { x: 0, y: 16, section: "Stem" });
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
          pts.push({ x: Math.round(Math.cos(a) * 28), y: Math.round(-8 + Math.sin(a) * 26), section: i < 3 ? "Upper" : "Lower" });
        }
        pts.push({ x: 0, y: -8, section: "Stamen" });
        break;
      case "Sunflower":
        pts.push({ x: 0, y: 36, section: "Stem" }, { x: -15, y: 22, section: "Leaf" }, { x: 15, y: 20, section: "Leaf" });
        addRing(0, -8, 28, 28, 8, 0, "Ray Petals");
        break;
      case "Orchid":
        pts.push({ x: -10, y: 34, section: "Stem" }, { x: -2, y: 14, section: "Stem" });
        pts.push({ x: 0, y: -32, section: "Dorsal" }, { x: -28, y: -12, section: "Wing L" }, { x: 28, y: -12, section: "Wing R" });
        pts.push({ x: -20, y: 12, section: "Petal L" }, { x: 20, y: 12, section: "Petal R" }, { x: 0, y: 4, section: "Lip" });
        break;
      case "Tulip":
        pts.push({ x: 0, y: 36, section: "Stem" }, { x: -18, y: 18, section: "Leaf" }, { x: 18, y: 18, section: "Leaf" });
        pts.push({ x: -18, y: -4, section: "Cup" }, { x: -16, y: -28, section: "Cup" }, { x: 0, y: -34, section: "Cup" }, { x: 16, y: -28, section: "Cup" }, { x: 18, y: -4, section: "Cup" }, { x: 0, y: 6, section: "Base" });
        break;
      case "Fern":
        for (let i = 0; i < 5; i++) {
          const y = 32 - i * 16;
          pts.push({ x: 0, y, section: "Rachis" });
          if (i > 0) {
            const w = 28 - i * 4;
            pts.push({ x: -w, y: y - 4, section: "Fronds" }, { x: w, y: y - 4, section: "Fronds" });
          }
        }
        break;
      case "Lotus":
        pts.push({ x: -26, y: 24, section: "Pad" }, { x: 26, y: 24, section: "Pad" }, { x: 0, y: 28, section: "Pad" });
        addRing(0, -4, 26, 20, 6, -Math.PI / 2, "Inner Petals");
        pts.push({ x: 0, y: -32, section: "Crown" });
        break;
      case "Hibiscus":
        pts.push({ x: -8, y: 34, section: "Stem" });
        addRing(0, -6, 28, 26, 5, -Math.PI / 2, "Ruffled Petals");
        pts.push({ x: 14, y: -20, section: "Stamen" }, { x: 22, y: -28, section: "Stamen" });
        break;
      case "Wildflower":
        pts.push({ x: 0, y: 36, section: "Stem" }, { x: -20, y: 12, section: "Branch" }, { x: 20, y: 12, section: "Branch" });
        addRing(-20, -12, 13, 13, 4, 0, "Left Bloom");
        addRing(20, -12, 13, 13, 4, 0, "Right Bloom");
        addRing(0, -24, 14, 14, 4, Math.PI / 4, "Top Bloom");
        break;
      case "Botanical Vine":
      default:
        pts.push(
          { x: -26, y: 32, section: "Tendril" },
          { x: -12, y: 14, section: "Tendril" },
          { x: -28, y: -2, section: "Leaf" },
          { x: 6, y: -2, section: "Tendril" },
          { x: 24, y: 10, section: "Bloom A" },
          { x: 18, y: -18, section: "Tendril" },
          { x: -8, y: -28, section: "Bloom B" },
          { x: 26, y: -32, section: "Tip" }
        );
        break;
    }
    return pts;
  }
}

/* ============================================================================
 * 4. PantographArm & 5. Pantograph
 * 4-bar brass linkage transforming miniature stylus coords to enlarged wall nib
 * ============================================================================ */
class PantographArm {
  static drawBar(ctx, x1, y1, x2, y2, thickness = 7) {
    ctx.save();
    ctx.strokeStyle = "#3e2613";
    ctx.lineWidth = thickness + 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, "#c89232");
    grad.addColorStop(0.5, "#ffe184");
    grad.addColorStop(1, "#a6731f");
    ctx.strokeStyle = grad;
    ctx.lineWidth = thickness;
    ctx.stroke();

    // Brass pivot rivets
    [
      [x1, y1],
      [x2, y2]
    ].forEach(([px, py]) => {
      ctx.fillStyle = "#f6f0e1";
      ctx.strokeStyle = "#6e4714";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, thickness * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }
}

class Pantograph {
  constructor(config, blueprint) {
    this.id = config.id;
    this.blueprint = blueprint;
    this.miniX = config.miniX;
    this.miniY = config.miniY;
    this.wallX = config.wallX;
    this.wallY = config.wallY;
    this.pivotX = config.pivotX ?? (this.miniX - 56);
    this.pivotY = config.pivotY ?? (this.miniY + 52);

    this.scale = config.initialScale ?? blueprint.targetScale;
    this.angleOffset = config.initialAngle ?? blueprint.targetAngle; // degrees
    this.minScale = 1.4;
    this.maxScale = 3.4;

    // Stylus starts near first reference point
    const p0 = blueprint.points[0] || { x: 0, y: 0 };
    this.stylusDx = p0.x;
    this.stylusDy = p0.y;
  }

  moveStylus(ddx, ddy) {
    this.stylusDx = clamp(this.stylusDx + ddx, -48, 48);
    this.stylusDy = clamp(this.stylusDy + ddy, -48, 48);
  }

  setStylusWorld(wx, wy) {
    this.stylusDx = clamp(wx - this.miniX, -48, 48);
    this.stylusDy = clamp(wy - this.miniY, -48, 48);
  }

  adjustScale(delta) {
    this.scale = +(clamp(this.scale + delta, this.minScale, this.maxScale)).toFixed(2);
  }

  adjustAngle(delta) {
    this.angleOffset = +(clamp(this.angleOffset + delta, -25, 25)).toFixed(1);
  }

  transformPoint(dx, dy) {
    const rad = degToRad(this.angleOffset);
    const sx = dx * this.scale;
    const sy = dy * this.scale;
    return {
      x: this.wallX + sx * Math.cos(rad) - sy * Math.sin(rad),
      y: this.wallY + sx * Math.sin(rad) + sy * Math.cos(rad)
    };
  }

  getStylusPos() {
    return { x: this.miniX + this.stylusDx, y: this.miniY + this.stylusDy };
  }

  getWallNibPos() {
    return this.transformPoint(this.stylusDx, this.stylusDy);
  }

  isScaleAligned() {
    return Math.abs(this.scale - this.blueprint.targetScale) <= 0.16;
  }

  isAngleAligned() {
    return Math.abs(this.angleOffset - this.blueprint.targetAngle) <= 3.5;
  }

  draw(ctx, isSelected) {
    const sty = this.getStylusPos();
    const nib = this.getWallNibPos();

    // Linkage elbow geometry for realistic articulated 4-bar pantograph
    const midX = (this.pivotX + nib.x) * 0.5;
    const midY = (this.pivotY + nib.y) * 0.5;
    const dx = nib.x - this.pivotX;
    const dy = nib.y - this.pivotY;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const elbowTop = { x: midX + nx * 62, y: midY + ny * 62 };
    const elbowSub = { x: (sty.x + nib.x) * 0.5 + nx * 28, y: (sty.y + nib.y) * 0.5 + ny * 28 };

    ctx.save();
    if (!isSelected) ctx.globalAlpha = 0.72;

    // Anchor plinth
    ctx.fillStyle = "#3f2818";
    ctx.strokeStyle = "#d49e3a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.pivotX, this.pivotY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mechanical brass arms
    PantographArm.drawBar(ctx, this.pivotX, this.pivotY, elbowTop.x, elbowTop.y, 6);
    PantographArm.drawBar(ctx, elbowTop.x, elbowTop.y, nib.x, nib.y, 6);
    PantographArm.drawBar(ctx, this.pivotX, this.pivotY, sty.x, sty.y, 5);
    PantographArm.drawBar(ctx, sty.x, sty.y, elbowSub.x, elbowSub.y, 5);
    PantographArm.drawBar(ctx, elbowSub.x, elbowSub.y, nib.x, nib.y, 5);

    // Tracing Stylus reticle
    ctx.strokeStyle = isSelected ? "#ffda7d" : "#a9c7b2";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sty.x, sty.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffda7d";
    ctx.beginPath();
    ctx.arc(sty.x, sty.y, 3, 0, Math.PI * 2);
    ctx.fill();

    // Enlarged Ink Nib on wall
    ctx.strokeStyle = this.isScaleAligned() && this.isAngleAligned() ? "#68e1fd" : "#f27da4";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(nib.x, nib.y, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = this.blueprint.petalColor;
    ctx.beginPath();
    ctx.arc(nib.x, nib.y, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/* ============================================================================
 * 6. BlueprintTracer & 7. DrawingWall
 * Tracks reference-point tracing, accuracy scoring, correction & wall blooming
 * ============================================================================ */
class BlueprintTracer {
  constructor(pantograph, blueprint) {
    this.pantograph = pantograph;
    this.blueprint = blueprint;
    this.activeIdx = 0;
    this.pointStates = blueprint.points.map(() => ({
      traced: false,
      accuracy: 0,
      wallX: 0,
      wallY: 0
    }));
    this.completed = false;
  }

  selectNextPoint() {
    const n = this.pointStates.length;
    for (let offset = 1; offset <= n; offset++) {
      const idx = (this.activeIdx + offset) % n;
      if (!this.pointStates[idx].traced || this.pointStates[idx].accuracy < 0.75) {
        this.activeIdx = idx;
        return;
      }
    }
    this.activeIdx = (this.activeIdx + 1) % n;
  }

  attemptTrace(contaminationLevel) {
    const pts = this.blueprint.points;
    const styX = this.pantograph.stylusDx;
    const styY = this.pantograph.stylusDy;

    // Prefer active point if within 16px, else find closest point within 15px
    let targetIdx = this.activeIdx;
    let dist = Math.hypot(styX - pts[targetIdx].x, styY - pts[targetIdx].y);
    if (dist > 16) {
      let bestIdx = -1;
      let bestD = 15;
      for (let i = 0; i < pts.length; i++) {
        const d = Math.hypot(styX - pts[i].x, styY - pts[i].y);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) return { success: false, reason: "Move stylus onto a pulsing reference point." };
      targetIdx = bestIdx;
      dist = bestD;
    }

    const pt = pts[targetIdx];
    const scaleErr = Math.abs(this.pantograph.scale - this.blueprint.targetScale);
    const angleErr = Math.abs(this.pantograph.angleOffset - this.blueprint.targetAngle);
    const contamPenalty = contaminationLevel * 0.42;
    const posPenalty = (dist / 16) * 0.14;
    const acc = clamp(1.0 - scaleErr * 0.45 - angleErr * 0.025 - contamPenalty - posPenalty, 0.25, 1.0);

    // Compute stamped wall coordinate with spore scatter if contaminated
    const nib = this.pantograph.getWallNibPos();
    const jitter = contaminationLevel * 12;
    this.pointStates[targetIdx] = {
      traced: true,
      accuracy: acc,
      wallX: nib.x + (Math.random() - 0.5) * jitter,
      wallY: nib.y + (Math.random() - 0.5) * jitter
    };

    // Advance active index cleanly to next untraced point
    const nextUntraced = this.pointStates.findIndex((s) => !s.traced);
    if (nextUntraced >= 0) {
      this.activeIdx = nextUntraced;
    }

    const allTraced = this.pointStates.every((s) => s.traced);
    const avgAcc = this.getAverageAccuracy();
    if (allTraced && avgAcc >= 0.65) {
      this.completed = true;
    }

    return {
      success: true,
      accuracy: acc,
      completedNow: this.completed,
      allTraced,
      avgAcc
    };
  }

  getCompletionPct() {
    const done = this.pointStates.filter((s) => s.traced).length;
    return Math.round((done / Math.max(1, this.pointStates.length)) * 100);
  }

  getAverageAccuracy() {
    const traced = this.pointStates.filter((s) => s.traced);
    if (!traced.length) return 1.0;
    const sum = traced.reduce((a, b) => a + b.accuracy, 0);
    return sum / traced.length;
  }
}

class DrawingWall {
  constructor(pantograph, blueprint, tracer, wallW = 240, wallH = 230) {
    this.pantograph = pantograph;
    this.blueprint = blueprint;
    this.tracer = tracer;
    this.w = wallW;
    this.h = wallH;
    this.bloomProgress = 0;
  }

  update(dt) {
    if (this.tracer.completed && this.bloomProgress < 1) {
      this.bloomProgress = Math.min(1, this.bloomProgress + dt * 1.4);
    }
  }

  _getTargetWallPt(pt) {
    const rad = degToRad(this.blueprint.targetAngle);
    const sx = pt.x * this.blueprint.targetScale;
    const sy = pt.y * this.blueprint.targetScale;
    return {
      x: this.pantograph.wallX + sx * Math.cos(rad) - sy * Math.sin(rad),
      y: this.pantograph.wallY + sx * Math.sin(rad) + sy * Math.cos(rad)
    };
  }

  drawMiniatureCard(ctx, isSelected) {
    const mx = this.pantograph.miniX;
    const my = this.pantograph.miniY;

    ctx.save();
    // Vellum pressed-flora card
    ctx.fillStyle = "#f2ead6";
    ctx.strokeStyle = isSelected ? "#ffda7d" : "#8a6d4b";
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(mx - 54, my - 54, 108, 108, 8);
    ctx.fill();
    ctx.stroke();

    // Miniature pressed-flora outline
    const pts = this.blueprint.points;
    ctx.strokeStyle = "rgba(64, 104, 78, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(mx + p.x, my + p.y);
      else ctx.lineTo(mx + p.x, my + p.y);
    });
    ctx.stroke();

    // Reference dots
    pts.forEach((p, idx) => {
      const st = this.tracer.pointStates[idx];
      const active = isSelected && idx === this.tracer.activeIdx;
      ctx.beginPath();
      ctx.arc(mx + p.x, my + p.y, active ? 5.2 : 3.4, 0, Math.PI * 2);
      ctx.fillStyle = st.traced
        ? st.accuracy >= 0.72
          ? "#2e9c64"
          : "#e09026"
        : active
        ? "#ffba26"
        : "#789280";
      ctx.fill();
    });

    ctx.font = "700 10px Georgia, serif";
    ctx.fillStyle = "#4d3822";
    ctx.textAlign = "center";
    ctx.fillText(this.blueprint.species.toUpperCase(), mx, my + 48);
    ctx.restore();
  }

  drawWallSurface(ctx, isSelected, contaminationLevel) {
    const wx = this.pantograph.wallX;
    const wy = this.pantograph.wallY;
    const hw = this.w * 0.5;
    const hh = this.h * 0.5;

    ctx.save();
    // Ornate limestone/stucco wall panel with mahogany frame
    ctx.fillStyle = "#4a301e";
    ctx.beginPath();
    ctx.roundRect(wx - hw - 10, wy - hh - 10, this.w + 20, this.h + 20, 12);
    ctx.fill();

    const stucco = ctx.createLinearGradient(wx - hw, wy - hh, wx + hw, wy + hh);
    stucco.addColorStop(0, "#f5efe0");
    stucco.addColorStop(1, "#e1d6be");
    ctx.fillStyle = stucco;
    ctx.strokeStyle = this.tracer.completed ? "#49c983" : isSelected ? "#ffda7d" : "#9e8b6e";
    ctx.lineWidth = this.tracer.completed ? 3.2 : 2;
    ctx.beginPath();
    ctx.roundRect(wx - hw, wy - hh, this.w, this.h, 8);
    ctx.fill();
    ctx.stroke();

    // Target architectural ghost guide
    const pts = this.blueprint.points;
    ctx.strokeStyle = "rgba(110, 130, 114, 0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    pts.forEach((p, i) => {
      const wp = this._getTargetWallPt(p);
      if (i === 0) ctx.moveTo(wp.x, wp.y);
      else ctx.lineTo(wp.x, wp.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Target reference nodes on wall
    pts.forEach((p, i) => {
      const wp = this._getTargetWallPt(p);
      const st = this.tracer.pointStates[i];
      const active = isSelected && i === this.tracer.activeIdx && !this.tracer.completed;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, active ? 7.5 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = st.traced
        ? st.accuracy >= 0.72
          ? "rgba(46, 156, 100, 0.85)"
          : "rgba(224, 144, 38, 0.85)"
        : active
        ? "rgba(255, 194, 46, 0.88)"
        : "rgba(116, 138, 122, 0.45)";
      ctx.fill();
    });

    // Traced botanical ink segments
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (let i = 1; i < pts.length; i++) {
      const prev = this.tracer.pointStates[i - 1];
      const cur = this.tracer.pointStates[i];
      if (prev.traced && cur.traced) {
        ctx.strokeStyle = cur.accuracy >= 0.72 ? this.blueprint.petalColor : "#d9822b";
        ctx.beginPath();
        ctx.moveTo(prev.wallX, prev.wallY);
        ctx.lineTo(cur.wallX, cur.wallY);
        ctx.stroke();
      }
    }

    // Spore contamination haze on wall
    if (contaminationLevel > 0.12 && !this.tracer.completed) {
      ctx.fillStyle = `rgba(155, 92, 204, ${contaminationLevel * 0.28})`;
      ctx.beginPath();
      ctx.roundRect(wx - hw, wy - hh, this.w, this.h, 8);
      ctx.fill();
    }

    // Blooming flower celebration overlay when completed
    if (this.bloomProgress > 0) {
      ctx.save();
      ctx.translate(wx, wy - 12);
      ctx.scale(this.bloomProgress, this.bloomProgress);
      ctx.globalAlpha = 0.88;
      const petalCount = 6;
      for (let k = 0; k < petalCount; k++) {
        ctx.save();
        ctx.rotate((k / petalCount) * Math.PI * 2);
        ctx.fillStyle = this.blueprint.petalColor;
        ctx.beginPath();
        ctx.ellipse(0, -34, 16, 28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = this.blueprint.accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Wall label & scale tag
    ctx.font = "700 11px Georgia, serif";
    ctx.fillStyle = "#4d3822";
    ctx.textAlign = "center";
    ctx.fillText(
      `${this.blueprint.species} Wall · Target ${this.blueprint.targetScale.toFixed(1)}x`,
      wx,
      wy + hh - 8
    );
    ctx.restore();
  }
}

/* ============================================================================
 * 8. CrystalPayload & 9. BalanceBeam
 * Real 1D gravity/tilt/friction crystal physics on a tilting mahogany beam
 * ============================================================================ */
class CrystalPayload {
  constructor() {
    this.pos = 0; // -105 .. +105 px along beam
    this.vel = 0;
    this.shattered = false;
  }

  reset() {
    this.pos = 0;
    this.vel = 0;
    this.shattered = false;
  }
}

class BalanceBeam {
  constructor(config) {
    this.id = config.id;
    this.x = config.x;
    this.y = config.y;
    this.halfLength = 104;
    this.angle = 0; // radians
    this.maxAngle = 0.42;
    this.sensitivity = config.sensitivity ?? 0.5; // environmental tilt strength
    this.stableMode = config.stableMode ?? false;
    this.crystal = new CrystalPayload();
    this.driftPhase = Math.random() * Math.PI * 2;
  }

  tilt(deltaRad) {
    if (this.stableMode) return;
    this.angle = clamp(this.angle + deltaRad, -this.maxAngle, this.maxAngle);
  }

  stabilizePulse() {
    this.angle *= 0.25;
    this.crystal.vel *= 0.35;
    this.crystal.pos *= 0.68;
  }

  update(dt, isActiveStation, sporeIntensity) {
    if (this.stableMode || this.crystal.shattered) return;

    this.driftPhase += dt * (1.2 + this.sensitivity * 0.9);
    const activeFactor = isActiveStation ? 1.0 : 0.26;
    const sporeTorque = Math.sin(this.driftPhase * 1.6) * sporeIntensity * 0.12;
    const envTorque =
      (Math.sin(this.driftPhase) * 0.085 + Math.cos(this.driftPhase * 0.6) * 0.04) *
      this.sensitivity *
      activeFactor;

    this.angle = clamp(this.angle + (envTorque + sporeTorque) * dt, -this.maxAngle, this.maxAngle);

    // Crystal sliding physics along beam
    const gravity = 285 * Math.sin(this.angle);
    this.crystal.vel += gravity * dt;
    this.crystal.vel *= Math.pow(0.28, dt); // realistic friction/damping
    this.crystal.pos += this.crystal.vel * dt;

    if (Math.abs(this.crystal.pos) >= this.halfLength) {
      this.crystal.shattered = true;
    }
  }

  isWarning() {
    return Math.abs(this.crystal.pos) > 64;
  }

  getStabilityPct() {
    return clamp(Math.round((1 - Math.abs(this.crystal.pos) / this.halfLength) * 100), 0, 100);
  }

  containsHandle(lx, ly) {
    return Math.abs(lx - this.x) <= this.halfLength + 18 && Math.abs(ly - this.y) <= 44;
  }

  draw(ctx, isSelected) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Brass fulcrum pedestal
    ctx.fillStyle = "#5c3d28";
    ctx.strokeStyle = "#d49e3a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 34);
    ctx.lineTo(22, 34);
    ctx.lineTo(6, 2);
    ctx.lineTo(-6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tilting beam
    ctx.rotate(this.angle);

    // Central emerald safe zone bracket
    ctx.fillStyle = "rgba(76, 201, 131, 0.24)";
    ctx.fillRect(-38, -9, 76, 14);

    // Mahogany beam bar
    ctx.fillStyle = "#7a4e30";
    ctx.strokeStyle = isSelected ? "#ffda7d" : "#cfa146";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-this.halfLength, -5, this.halfLength * 2, 10, 4);
    ctx.fill();
    ctx.stroke();

    // End stops & warning markers
    ctx.fillStyle = this.isWarning() ? "#ff6262" : "#d49e3a";
    ctx.fillRect(-this.halfLength, -12, 5, 16);
    ctx.fillRect(this.halfLength - 5, -12, 5, 16);

    // Fragile Azure Crystal Payload
    if (!this.crystal.shattered) {
      const cx = this.crystal.pos;
      const cy = -18;

      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
      glow.addColorStop(0, this.isWarning() ? "rgba(255, 98, 98, 0.65)" : "rgba(104, 225, 253, 0.55)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = this.isWarning() ? "#ff8899" : "#68e1fd";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 16);
      ctx.lineTo(cx + 11, cy - 2);
      ctx.lineTo(cx + 7, cy + 13);
      ctx.lineTo(cx - 7, cy + 13);
      ctx.lineTo(cx - 11, cy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Label
    ctx.save();
    ctx.font = "700 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = this.isWarning() ? "#ff8080" : "#e6dec6";
    ctx.fillText(`${this.id} (${radToDeg(this.angle).toFixed(1)}°)`, this.x, this.y + 48);
    ctx.restore();
  }
}

/* ============================================================================
 * 10. ResourceManager
 * Manages Energy, Floral Ink, Crystal Stability, Contamination Resistance & pickups
 * ============================================================================ */
class ResourceManager {
  constructor(cfg = {}) {
    this.energy = cfg.energy ?? 100;
    this.ink = cfg.ink ?? 100;
    this.crystalStability = 100;
    this.contaminationResist = cfg.resist ?? 100;
    this.pickups = []; // { x, y, type, amount, label, collected }
    this.spawnTimer = 10;
    this.enablePickups = cfg.enablePickups ?? false;
  }

  consumeMovement(dt) {
    this.energy = clamp(this.energy - 0.8 * dt, 0, 100);
  }

  consumeAdjustment() {
    this.energy = clamp(this.energy - 1.4, 0, 100);
  }

  consumeTrace(contamination) {
    const inkCost = 4.2 * (1 + contamination * 0.75);
    const energyCost = 2.0;
    this.ink = clamp(this.ink - inkCost, 0, 100);
    this.energy = clamp(this.energy - energyCost, 0, 100);
  }

  update(dt, sporeIntensity, avgCrystalStability, isTracingContaminated) {
    // Passive gentle solar recharge when energy is low and air is calm
    if (sporeIntensity < 0.35) {
      this.energy = clamp(this.energy + 1.4 * dt, 0, 100);
    }

    this.crystalStability = clamp(avgCrystalStability, 0, 100);

    if (sporeIntensity > 0.45) {
      const drain = (sporeIntensity - 0.35) * (isTracingContaminated ? 4.5 : 1.5);
      this.contaminationResist = clamp(this.contaminationResist - drain * dt, 0, 100);
    } else {
      this.contaminationResist = clamp(this.contaminationResist + 1.8 * dt, 0, 100);
    }

    if (this.enablePickups) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.pickups.filter((p) => !p.collected).length < 2) {
        this._spawnPickup();
        this.spawnTimer = 14;
      }
    }
  }

  _spawnPickup() {
    const types = [
      { type: "ink", label: "Floral Ink Vial", color: "#f27da4", amount: 28 },
      { type: "energy", label: "Solar Dew Cell", color: "#ffda7d", amount: 30 },
      { type: "resist", label: "Botanical Filter", color: "#b597e8", amount: 32 }
    ];
    const pick = types[Math.floor(Math.random() * types.length)];
    this.pickups.push({
      ...pick,
      x: 560 + Math.random() * 180,
      y: 558,
      bobPhase: Math.random() * 6,
      collected: false
    });
  }

  collectAt(lx, ly) {
    for (const p of this.pickups) {
      if (!p.collected && Math.hypot(lx - p.x, ly - p.y) <= 24) {
        this._applyPickup(p);
        return p;
      }
    }
    return null;
  }

  collectFirstAvailable() {
    const p = this.pickups.find((item) => !item.collected);
    if (p) {
      this._applyPickup(p);
      return p;
    }
    return null;
  }

  _applyPickup(p) {
    p.collected = true;
    if (p.type === "ink") this.ink = clamp(this.ink + p.amount, 0, 100);
    if (p.type === "energy") this.energy = clamp(this.energy + p.amount, 0, 100);
    if (p.type === "resist") this.contaminationResist = clamp(this.contaminationResist + p.amount, 0, 100);
  }

  drawPickups(ctx, time) {
    for (const p of this.pickups) {
      if (p.collected) continue;
      const py = p.y + Math.sin(time * 3 + p.bobPhase) * 4;
      ctx.save();
      ctx.translate(p.x, py);

      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      g.addColorStop(0, p.color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      // Glass ampoule bottle
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "#f6f0e1";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-8, -11, 16, 22, 5);
      ctx.fill();
      ctx.stroke();

      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.fillStyle = "#f6f0e1";
      ctx.textAlign = "center";
      ctx.fillText(`+ ${p.label}`, 0, -17);
      ctx.restore();
    }
  }
}

/* ============================================================================
 * 11. SporeSystem
 * Animated floating spore clouds, periodic contamination waves & warnings
 * ============================================================================ */
class SporeSystem {
  constructor(cfg = {}) {
    this.enabled = cfg.enabled ?? false;
    this.baseIntensity = cfg.baseIntensity ?? 0;
    this.waveAmplitude = cfg.waveAmplitude ?? 0;
    this.waveSpeed = cfg.waveSpeed ?? 0.35;
    this.time = 0;
    this.intensity = 0; // 0 .. 1
    this.spores = [];

    for (let i = 0; i < 45; i++) {
      this.spores.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        r: 2 + Math.random() * 3.5,
        speedX: 25 + Math.random() * 45,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  update(dt) {
    this.time += dt;
    if (!this.enabled) {
      this.intensity = 0;
    } else {
      const wave = Math.sin(this.time * this.waveSpeed) * 0.5 + 0.5;
      this.intensity = clamp(this.baseIntensity + this.waveAmplitude * wave, 0.05, 1.0);
    }

    const drift = 24 + this.intensity * 90;
    for (const s of this.spores) {
      s.x += (s.speedX + drift) * dt;
      s.y += Math.sin(this.time * 1.5 + s.phase) * 22 * dt;
      if (s.x > LOGICAL_WIDTH + 30) {
        s.x = -20;
        s.y = 60 + Math.random() * (LOGICAL_HEIGHT - 160);
      }
    }
  }

  getWarningState() {
    if (!this.enabled) return "CLEAR AIR";
    if (this.intensity >= 0.62) return "HIGH CONTAMINATION";
    if (this.intensity >= 0.42) return "SPORE WARNING";
    return "SAFE AIRFLOW";
  }

  draw(ctx) {
    if (!this.enabled && this.baseIntensity === 0) return;
    ctx.save();
    const alphaScale = 0.25 + this.intensity * 0.75;
    for (const s of this.spores) {
      ctx.fillStyle =
        this.intensity > 0.5
          ? `rgba(181, 151, 232, ${0.55 * alphaScale})`
          : `rgba(255, 224, 130, ${0.35 * alphaScale})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/* ============================================================================
 * 12. LevelManager
 * Defines all 10 unique botanical conservatory levels & saves progress
 * ============================================================================ */
class LevelManager {
  constructor() {
    this.levels = this._buildLevels();
    this.progress = this._loadProgress();
  }

  _defaultProgress() {
    return { unlockedUpTo: 1, results: {} };
  }

  _loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return this._defaultProgress();
      const parsed = JSON.parse(raw);
      return {
        unlockedUpTo: clamp(parsed.unlockedUpTo || 1, 1, 10),
        results: parsed.results || {}
      };
    } catch (_) {
      return this._defaultProgress();
    }
  }

  saveProgress() {
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.progress));
    } catch (_) {}
  }

  resetProgress() {
    this.progress = this._defaultProgress();
    this.saveProgress();
  }

  recordCompletion(levelNum, stars, score, elapsed) {
    const prev = this.progress.results[levelNum];
    this.progress.results[levelNum] = {
      stars: Math.max(stars, prev?.stars || 0),
      score: Math.max(score, prev?.score || 0),
      bestTime: prev ? Math.min(elapsed, prev.bestTime) : elapsed
    };
    if (levelNum >= this.progress.unlockedUpTo && levelNum < 10) {
      this.progress.unlockedUpTo = levelNum + 1;
    }
    this.saveProgress();
  }

  getLevel(num) {
    return this.levels.find((l) => l.num === num) || this.levels[0];
  }

  _buildLevels() {
    return [
      // LEVEL 1 – THE FIRST BLOOM
      {
        num: 1,
        name: "THE FIRST BLOOM",
        difficulty: "Easy",
        speciesSummary: "Rose",
        palette: { top: "#113726", mid: "#286649", bot: "#0e241a" },
        spores: { enabled: false },
        resources: { energy: 100, ink: 100, resist: 100, enablePickups: false },
        timeLimit: 0,
        hint: "Move stylus with Arrow Keys or Mouse Drag to each pulsing point and press SPACE to trace the Rose!",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Rose", targetScale: 2.0, targetAngle: 0, petalColor: "#f27da4", accentColor: "#ffda7d" },
            pantograph: { id: "P1", miniX: 350, miniY: 470, wallX: 675, wallY: 255, initialScale: 2.0, initialAngle: 0 },
            beam: { id: "BEAM-1", x: 675, y: 520, sensitivity: 0, stableMode: true }
          }
        ]
      },

      // LEVEL 2 – THE ART OF SCALE
      {
        num: 2,
        name: "THE ART OF SCALE",
        difficulty: "Easy",
        speciesSummary: "Lily",
        palette: { top: "#153d30", mid: "#2e7359", bot: "#102820" },
        spores: { enabled: false },
        resources: { energy: 100, ink: 100, resist: 100, enablePickups: false },
        timeLimit: 0,
        hint: "Press W / S to adjust scale to 2.5x before tracing the Lily onto the wall, and keep the crystal near center!",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Lily", targetScale: 2.5, targetAngle: 0, petalColor: "#f5c2d7", accentColor: "#f29b4b" },
            pantograph: { id: "P1", miniX: 340, miniY: 470, wallX: 675, wallY: 255, initialScale: 1.7, initialAngle: 0 },
            beam: { id: "BEAM-1", x: 675, y: 525, sensitivity: 0.25, stableMode: false }
          }
        ]
      },

      // LEVEL 3 – THE FRAGILE CRYSTAL
      {
        num: 3,
        name: "THE FRAGILE CRYSTAL",
        difficulty: "Easy",
        speciesSummary: "Sunflower",
        palette: { top: "#1a3b24", mid: "#356e43", bot: "#112416" },
        spores: { enabled: false },
        resources: { energy: 100, ink: 90, resist: 100, enablePickups: true },
        timeLimit: 0,
        hint: "Keep the crystal centered by dragging the balance beam (or pressing E / Tilt buttons) while tracing the Sunflower!",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Sunflower", targetScale: 2.2, targetAngle: 0, petalColor: "#ffca3a", accentColor: "#633f24" },
            pantograph: { id: "P1", miniX: 340, miniY: 470, wallX: 675, wallY: 255, initialScale: 1.8, initialAngle: 0 },
            beam: { id: "BEAM-1", x: 675, y: 525, sensitivity: 0.68, stableMode: false }
          }
        ]
      },

      // LEVEL 4 – SPORE GARDEN
      {
        num: 4,
        name: "SPORE GARDEN",
        difficulty: "Easy - Medium",
        speciesSummary: "Orchid",
        palette: { top: "#1b2e33", mid: "#2d595c", bot: "#0f1e21" },
        spores: { enabled: true, baseIntensity: 0.12, waveAmplitude: 0.68, waveSpeed: 0.42 },
        resources: { energy: 100, ink: 92, resist: 100, enablePickups: true },
        timeLimit: 0,
        hint: "Watch for SPORE WARNINGS! Wait for SAFE AIRFLOW before stamping points to preserve accuracy and ink.",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Orchid", targetScale: 2.3, targetAngle: 0, petalColor: "#b597e8", accentColor: "#f27da4" },
            pantograph: { id: "P1", miniX: 340, miniY: 470, wallX: 675, wallY: 255, initialScale: 2.0, initialAngle: 0 },
            beam: { id: "BEAM-1", x: 675, y: 525, sensitivity: 0.72, stableMode: false }
          }
        ]
      },

      // LEVEL 5 – DOUBLE BLOOM
      {
        num: 5,
        name: "DOUBLE BLOOM",
        difficulty: "Medium",
        speciesSummary: "Tulip & Hibiscus",
        palette: { top: "#1e3628", mid: "#366348", bot: "#101f16" },
        spores: { enabled: true, baseIntensity: 0.15, waveAmplitude: 0.58, waveSpeed: 0.48 },
        resources: { energy: 95, ink: 85, resist: 100, enablePickups: true },
        timeLimit: 0,
        hint: "Complete both Tulip (2.0x) and Hibiscus (2.4x) walls! Click a wall/card or press TAB to switch stations; collect Ink Vials!",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Tulip", targetScale: 2.0, targetAngle: 0, petalColor: "#f26b8a", accentColor: "#ffda7d" },
            pantograph: { id: "P1", miniX: 335, miniY: 465, wallX: 465, wallY: 245, initialScale: 1.7, initialAngle: 0 },
            beam: { id: "BEAM-1", x: 640, y: 525, sensitivity: 0.78, stableMode: false }
          },
          {
            id: "S2",
            blueprint: { id: "BP2", species: "Hibiscus", targetScale: 2.4, targetAngle: 0, petalColor: "#ff758f", accentColor: "#ffe082" },
            pantograph: { id: "P2", miniX: 935, miniY: 465, wallX: 815, wallY: 245, initialScale: 2.0, initialAngle: 0 },
            beam: null // Shares central crystal beam on Level 5
          }
        ]
      },

      // LEVEL 6 – THE COMPLEX PANTOGRAPH
      {
        num: 6,
        name: "THE COMPLEX PANTOGRAPH",
        difficulty: "Medium",
        speciesSummary: "Fern",
        palette: { top: "#132e22", mid: "#285e45", bot: "#0a1c14" },
        spores: { enabled: true, baseIntensity: 0.18, waveAmplitude: 0.65, waveSpeed: 0.55 },
        resources: { energy: 95, ink: 90, resist: 95, enablePickups: true },
        timeLimit: 0,
        hint: "Pantograph arm angle is skewed! Use A / D to align Angle to 0° AND W / S to set Scale to 2.6x before tracing the Fern.",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Fern", targetScale: 2.6, targetAngle: 0, petalColor: "#4cd98d", accentColor: "#a9e8b8" },
            pantograph: { id: "P1", miniX: 340, miniY: 470, wallX: 675, wallY: 255, initialScale: 1.9, initialAngle: 12 },
            beam: { id: "BEAM-1", x: 675, y: 525, sensitivity: 0.88, stableMode: false }
          }
        ]
      },

      // LEVEL 7 – THE GRAND CONSERVATORY
      {
        num: 7,
        name: "THE GRAND CONSERVATORY",
        difficulty: "Medium - Hard",
        speciesSummary: "Lotus, Wildflower & Rose",
        palette: { top: "#152b38", mid: "#2d5769", bot: "#0d1b24" },
        spores: { enabled: true, baseIntensity: 0.22, waveAmplitude: 0.68, waveSpeed: 0.58 },
        resources: { energy: 90, ink: 88, resist: 95, enablePickups: true },
        timeLimit: 0,
        hint: "Restore all 3 botanical specimens across the Grand Conservatory! Watch ink & collect conservatory ampoules.",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Lotus", targetScale: 1.9, targetAngle: 0, petalColor: "#ffa6c9", accentColor: "#ffda7d" },
            pantograph: { id: "P1", miniX: 335, miniY: 465, wallX: 390, wallY: 240, initialScale: 2.2, initialAngle: -8 },
            beam: { id: "BEAM-1", x: 640, y: 525, sensitivity: 0.92, stableMode: false }
          },
          {
            id: "S2",
            blueprint: { id: "BP2", species: "Wildflower", targetScale: 2.1, targetAngle: 0, petalColor: "#b597e8", accentColor: "#ffda7d" },
            pantograph: { id: "P2", miniX: 640, miniY: 420, wallX: 640, wallY: 240, initialScale: 1.6, initialAngle: 6 },
            beam: null
          },
          {
            id: "S3",
            blueprint: { id: "BP3", species: "Rose", targetScale: 1.8, targetAngle: 0, petalColor: "#f27da4", accentColor: "#ffda7d" },
            pantograph: { id: "P3", miniX: 945, miniY: 465, wallX: 890, wallY: 240, initialScale: 2.3, initialAngle: 0 },
            beam: null
          }
        ]
      },

      // LEVEL 8 – DUAL PANTOGRAPH NETWORK
      {
        num: 8,
        name: "DUAL PANTOGRAPH NETWORK",
        difficulty: "Hard",
        speciesSummary: "Hibiscus & Orchid",
        palette: { top: "#20223b", mid: "#3a456e", bot: "#111424" },
        spores: { enabled: true, baseIntensity: 0.24, waveAmplitude: 0.72, waveSpeed: 0.64 },
        resources: { energy: 90, ink: 85, resist: 90, enablePickups: true },
        timeLimit: 0,
        hint: "Two separate Pantograph Networks & TWO Crystal Beams! Switch stations with TAB and keep both crystals balanced!",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Hibiscus", targetScale: 2.0, targetAngle: 0, petalColor: "#ff758f", accentColor: "#ffe082" },
            pantograph: { id: "P1", miniX: 335, miniY: 465, wallX: 460, wallY: 240, initialScale: 1.6, initialAngle: -10 },
            beam: { id: "BEAM-1", x: 460, y: 525, sensitivity: 0.95, stableMode: false }
          },
          {
            id: "S2",
            blueprint: { id: "BP2", species: "Orchid", targetScale: 2.5, targetAngle: 0, petalColor: "#b597e8", accentColor: "#f27da4" },
            pantograph: { id: "P2", miniX: 945, miniY: 465, wallX: 820, wallY: 240, initialScale: 1.9, initialAngle: 10 },
            beam: { id: "BEAM-2", x: 820, y: 525, sensitivity: 0.98, stableMode: false }
          }
        ]
      },

      // LEVEL 9 – THE SPORE STORM
      {
        num: 9,
        name: "THE SPORE STORM",
        difficulty: "Very Hard",
        speciesSummary: "Botanical Vine & Sunflower",
        palette: { top: "#241936", mid: "#422b59", bot: "#120d1c" },
        spores: { enabled: true, baseIntensity: 0.3, waveAmplitude: 0.7, waveSpeed: 0.72 },
        resources: { energy: 85, ink: 82, resist: 85, enablePickups: true },
        timeLimit: 180,
        hint: "SPORE STORM (180s)! Collect botanical filters & ink vials while balancing unstable beams and timing safe tracing windows!",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Botanical Vine", targetScale: 2.2, targetAngle: 0, petalColor: "#6be39f", accentColor: "#f27da4" },
            pantograph: { id: "P1", miniX: 335, miniY: 465, wallX: 460, wallY: 240, initialScale: 1.7, initialAngle: 12 },
            beam: { id: "BEAM-1", x: 460, y: 525, sensitivity: 1.12, stableMode: false }
          },
          {
            id: "S2",
            blueprint: { id: "BP2", species: "Sunflower", targetScale: 2.4, targetAngle: 0, petalColor: "#ffca3a", accentColor: "#633f24" },
            pantograph: { id: "P2", miniX: 945, miniY: 465, wallX: 820, wallY: 240, initialScale: 2.8, initialAngle: -10 },
            beam: { id: "BEAM-2", x: 820, y: 525, sensitivity: 1.15, stableMode: false }
          }
        ]
      },

      // LEVEL 10 – THE ULTIMATE HERBARIUM
      {
        num: 10,
        name: "THE ULTIMATE HERBARIUM",
        difficulty: "Expert",
        speciesSummary: "Botanical Vine, Orchid & Lotus",
        palette: { top: "#102820", mid: "#285c49", bot: "#171429" },
        spores: { enabled: true, baseIntensity: 0.28, waveAmplitude: 0.72, waveSpeed: 0.76 },
        resources: { energy: 88, ink: 85, resist: 88, enablePickups: true },
        timeLimit: 240,
        hint: "FINALE (240s): Complete all 3 pantograph networks across 3 walls & 3 crystal beams to restore the entire conservatory!",
        stations: [
          {
            id: "S1",
            blueprint: { id: "BP1", species: "Botanical Vine", targetScale: 1.8, targetAngle: 0, petalColor: "#6be39f", accentColor: "#f27da4" },
            pantograph: { id: "P1", miniX: 335, miniY: 465, wallX: 385, wallY: 235, initialScale: 2.4, initialAngle: -10 },
            beam: { id: "BEAM-1", x: 385, y: 525, sensitivity: 1.15, stableMode: false }
          },
          {
            id: "S2",
            blueprint: { id: "BP2", species: "Orchid", targetScale: 2.1, targetAngle: 0, petalColor: "#b597e8", accentColor: "#f27da4" },
            pantograph: { id: "P2", miniX: 640, miniY: 410, wallX: 640, wallY: 235, initialScale: 1.6, initialAngle: 9 },
            beam: { id: "BEAM-2", x: 640, y: 525, sensitivity: 1.18, stableMode: false }
          },
          {
            id: "S3",
            blueprint: { id: "BP3", species: "Lotus", targetScale: 2.0, targetAngle: 0, petalColor: "#ffa6c9", accentColor: "#ffda7d" },
            pantograph: { id: "P3", miniX: 945, miniY: 465, wallX: 895, wallY: 235, initialScale: 2.6, initialAngle: 12 },
            beam: { id: "BEAM-3", x: 895, y: 525, sensitivity: 1.15, stableMode: false }
          }
        ]
      }
    ];
  }
}

/* ============================================================================
 * 13. HUDManager
 * Updates Top, Left, Right, and Bottom botanical HUD readouts & buttons
 * ============================================================================ */
class HUDManager {
  constructor(game) {
    this.game = game;
    this.elOverlay = document.getElementById("hud-overlay");
    this.elTitle = document.getElementById("hud-level-title");
    this.elDiff = document.getElementById("hud-diff-badge");
    this.elScore = document.getElementById("hud-score-val");
    this.elGuide = document.getElementById("hud-guide-banner");
    this.elGuideText = document.getElementById("hud-guide-text");

    this.elBpSelector = document.getElementById("hud-bp-selector");
    this.elSpecies = document.getElementById("hud-bp-species");
    this.elRefPt = document.getElementById("hud-ref-point");
    this.elBpPct = document.getElementById("hud-bp-pct");
    this.elPantoStatus = document.getElementById("hud-panto-status");

    this.elEnergyVal = document.getElementById("res-energy-val");
    this.elEnergyBar = document.getElementById("res-energy-bar");
    this.elInkVal = document.getElementById("res-ink-val");
    this.elInkBar = document.getElementById("res-ink-bar");
    this.elCrystalVal = document.getElementById("res-crystal-val");
    this.elCrystalBar = document.getElementById("res-crystal-bar");
    this.elResistVal = document.getElementById("res-resist-val");
    this.elResistBar = document.getElementById("res-resist-bar");
    this.elBeamAngle = document.getElementById("hud-beam-angle");
    this.elContamBox = document.getElementById("hud-contam-box");
    this.elContamStatus = document.getElementById("hud-contam-status");

    this.elScaleVal = document.getElementById("hud-scale-val");
    this.elAccuracyVal = document.getElementById("hud-accuracy-val");
    this.elSporeVal = document.getElementById("hud-spore-val");
    this.elWallProg = document.getElementById("hud-wall-prog");
    this.elTimerLabel = document.getElementById("hud-timer-label");
    this.elTimerVal = document.getElementById("hud-timer-val");

    this._lastSig = "";
    this._bindButtons();
  }

  _bindButtons() {
    document.getElementById("hud-btn-scale-dn").onclick = () => this.game.adjustActiveScale(-0.1);
    document.getElementById("hud-btn-scale-up").onclick = () => this.game.adjustActiveScale(0.1);
    document.getElementById("hud-btn-ang-dn").onclick = () => this.game.adjustActiveAngle(-2);
    document.getElementById("hud-btn-ang-up").onclick = () => this.game.adjustActiveAngle(2);
    document.getElementById("hud-btn-prev-pt").onclick = () => this.game.cycleRefPoint();
    document.getElementById("hud-btn-trace").onclick = () => this.game.traceCurrentPoint();

    document.getElementById("hud-btn-tilt-l").onclick = () => this.game.tiltActiveBeam(-0.07);
    document.getElementById("hud-btn-tilt-r").onclick = () => this.game.tiltActiveBeam(0.07);
    document.getElementById("hud-btn-stabilize").onclick = () => this.game.interactMechanism();

    document.getElementById("hud-btn-restart").onclick = () => {
      this.game.audio.playClick();
      this.game.restartLevel();
    };
    document.getElementById("hud-btn-pause").onclick = () => {
      this.game.audio.playClick();
      this.game.togglePause();
    };
    document.getElementById("hud-btn-help").onclick = () => {
      this.game.audio.playClick();
      this.game.openTutorial(true);
    };
    document.getElementById("hud-btn-sound").onclick = () => this.game.toggleMute();
  }

  show(visible) {
    this.elOverlay.classList.toggle("active", visible);
  }

  setupLevel(cfg) {
    this.elTitle.textContent = `LVL ${String(cfg.num).padStart(2, "0")} — ${cfg.name}`;
    this.elDiff.textContent = cfg.difficulty.toUpperCase();
    this._lastSig = "";
  }

  update() {
    const g = this.game;
    const st = g.getActiveStation();
    if (!st) return;

    this.elScore.textContent = `SCORE: ${g.liveScore.toLocaleString()}`;
    this.elSpecies.textContent = st.blueprint.species;
    this.elRefPt.textContent = `${st.tracer.activeIdx + 1} / ${st.blueprint.points.length}`;
    this.elBpPct.textContent = `${st.tracer.getCompletionPct()}%`;

    if (st.tracer.completed) {
      this.elPantoStatus.textContent = "BLOOMED";
      this.elPantoStatus.className = "status-pill done";
    } else if (!st.pantograph.isScaleAligned()) {
      this.elPantoStatus.textContent = "ADJUST SCALE";
      this.elPantoStatus.className = "status-pill warn";
    } else if (!st.pantograph.isAngleAligned()) {
      this.elPantoStatus.textContent = "ADJUST ANGLE";
      this.elPantoStatus.className = "status-pill warn";
    } else {
      this.elPantoStatus.textContent = "ALIGNED";
      this.elPantoStatus.className = "status-pill";
    }

    const r = g.resources;
    this.elEnergyVal.textContent = `${Math.round(r.energy)}%`;
    this.elEnergyBar.style.width = `${r.energy}%`;
    this.elInkVal.textContent = `${Math.round(r.ink)}%`;
    this.elInkBar.style.width = `${r.ink}%`;
    this.elCrystalVal.textContent = `${Math.round(r.crystalStability)}%`;
    this.elCrystalBar.style.width = `${r.crystalStability}%`;
    this.elResistVal.textContent = `${Math.round(r.contaminationResist)}%`;
    this.elResistBar.style.width = `${r.contaminationResist}%`;

    const beam = g.getActiveBeam();
    this.elBeamAngle.textContent = beam ? `${radToDeg(beam.angle).toFixed(1)}°` : "0.0°";

    const spState = g.spores.getWarningState();
    this.elContamStatus.textContent = spState;
    this.elContamBox.classList.toggle("alert", g.spores.intensity >= 0.42);

    this.elScaleVal.textContent = `${st.pantograph.scale.toFixed(1)}x / ${st.blueprint.targetScale.toFixed(1)}x`;
    this.elAccuracyVal.textContent = `${Math.round(g.getOverallAccuracy() * 100)}%`;
    this.elSporeVal.textContent = `${Math.round(g.spores.intensity * 100)}% · ${spState.split(" ")[0]}`;

    const bloomed = g.stations.filter((s) => s.tracer.completed).length;
    this.elWallProg.textContent = `${bloomed} / ${g.stations.length} BLOOMED`;

    // Contextual warning / hint banner
    const anyWarn = g.beams.some((b) => b.isWarning());
    if (anyWarn) {
      this.elGuideText.textContent = "CRYSTAL WARNING: Tilt balance beam or press E to center crystal!";
      this.elGuide.classList.add("warn");
    } else if (g.spores.intensity >= 0.55) {
      this.elGuideText.textContent = "SPORE CONTAMINATION HIGH — Wait for safe airflow or collect Filter Ampoules!";
      this.elGuide.classList.add("warn");
    } else {
      this.elGuideText.textContent = g.currentLevelCfg.hint;
      this.elGuide.classList.remove("warn");
    }

    if (g.currentLevelCfg.timeLimit > 0) {
      const rem = Math.max(0, Math.ceil(g.currentLevelCfg.timeLimit - g.elapsedTime));
      this.elTimerLabel.textContent = "REMAINING";
      this.elTimerVal.textContent = this._fmtTime(rem);
      this.elTimerVal.classList.toggle("urgent", rem <= 30);
    } else {
      this.elTimerLabel.textContent = "ELAPSED";
      this.elTimerVal.textContent = this._fmtTime(Math.floor(g.elapsedTime));
      this.elTimerVal.classList.remove("urgent");
    }

    const sig = `${g.activeStationIdx}|${g.stations.map((s) => (s.tracer.completed ? 1 : 0)).join(",")}`;
    if (sig !== this._lastSig) {
      this._lastSig = sig;
      this.elBpSelector.innerHTML = "";
      g.stations.forEach((s, idx) => {
        const b = document.createElement("button");
        b.className = `bp-pill${idx === g.activeStationIdx ? " active" : ""}${s.tracer.completed ? " done" : ""}`;
        b.textContent = s.tracer.completed ? `${s.blueprint.species} ✓` : s.blueprint.species;
        b.onclick = () => {
          g.activeStationIdx = idx;
          g.audio.playClick();
        };
        this.elBpSelector.appendChild(b);
      });
    }
  }

  _fmtTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
}

/* ============================================================================
 * 14. GameManager
 * Coordinates Canvas rendering, 60fps loop, 8-chapter tutorial, inputs & state
 * ============================================================================ */
class GameManager {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.audio = new AudioManager();
    this.environment = new BotanicalEnvironment();
    this.levelManager = new LevelManager();
    this.hud = new HUDManager(this);

    this.state = "menu"; // menu, levels, tutorial, settings, credits, playing, paused, win, victory, gameover
    this.returnScreen = "menu";
    this.viewTransform = { scale: 1, offsetX: 0, offsetY: 0 };

    this.currentLevelNum = 1;
    this.currentLevelCfg = null;
    this.stations = [];
    this.beams = [];
    this.resources = new ResourceManager();
    this.spores = new SporeSystem();
    this.activeStationIdx = 0;
    this.elapsedTime = 0;
    this.liveScore = 0;
    this.globalTime = 0;

    // Input state
    this.keys = new Set();
    this.dragMode = null; // "stylus" | "beam"
    this.dragBeam = null;

    // Tutorial state (8 chapters)
    this.tutorialChapter = 0;
    this.tutScale = 2.0;
    this.tutTraced = [false, false, false, false];
    this.tutBeamAngle = 0.08;
    this.tutCrystalPos = 25;
    this.tutCrystalVel = 0;

    this._bindEvents();
    this._bindUI();
    this._resize();
    window.addEventListener("resize", () => this._resize());
    this._refreshMenuSummary();

    this.lastTs = performance.now();
    requestAnimationFrame((ts) => this._loop(ts));
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    const sx = this.canvas.width / LOGICAL_WIDTH;
    const sy = this.canvas.height / LOGICAL_HEIGHT;
    const scale = Math.min(sx, sy);
    this.viewTransform = {
      scale,
      offsetX: (this.canvas.width - LOGICAL_WIDTH * scale) * 0.5,
      offsetY: (this.canvas.height - LOGICAL_HEIGHT * scale) * 0.5
    };
  }

  _toLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (this.canvas.width / rect.width);
    const py = (clientY - rect.top) * (this.canvas.height / rect.height);
    return {
      x: (px - this.viewTransform.offsetX) / this.viewTransform.scale,
      y: (py - this.viewTransform.offsetY) / this.viewTransform.scale
    };
  }

  _bindEvents() {
    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        if (this.state === "playing") e.preventDefault();
      }
      this.keys.add(e.code);
      this._handleKeyDown(e.code);
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener("mousedown", (e) => {
      if (this.state !== "playing") return;
      const pt = this._toLogical(e.clientX, e.clientY);

      // 1. Check resource pickups
      const picked = this.resources.collectAt(pt.x, pt.y);
      if (picked) {
        this.audio.playResourceCollect();
        return;
      }

      // 2. Check balance beam drag
      for (const b of this.beams) {
        if (b.containsHandle(pt.x, pt.y) && !b.stableMode) {
          this.dragMode = "beam";
          this.dragBeam = b;
          return;
        }
      }

      // 3. Check clicking on another station's miniature card or wall to select it
      for (let i = 0; i < this.stations.length; i++) {
        const s = this.stations[i];
        const onMini = Math.abs(pt.x - s.pantograph.miniX) <= 58 && Math.abs(pt.y - s.pantograph.miniY) <= 58;
        const onWall = Math.abs(pt.x - s.pantograph.wallX) <= 125 && Math.abs(pt.y - s.pantograph.wallY) <= 120;
        if (onMini || onWall) {
          this.activeStationIdx = i;
          if (onMini) {
            s.pantograph.setStylusWorld(pt.x, pt.y);
            this.dragMode = "stylus";
          } else {
            this.audio.playClick();
          }
          return;
        }
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (this.state !== "playing" || !this.dragMode) return;
      const pt = this._toLogical(e.clientX, e.clientY);
      if (this.dragMode === "stylus") {
        const st = this.getActiveStation();
        if (st) st.pantograph.setStylusWorld(pt.x, pt.y);
      } else if (this.dragMode === "beam" && this.dragBeam) {
        const targetAng = clamp((pt.x - this.dragBeam.x) * 0.004, -this.dragBeam.maxAngle, this.dragBeam.maxAngle);
        this.dragBeam.angle = targetAng;
      }
    });

    window.addEventListener("mouseup", () => {
      this.dragMode = null;
      this.dragBeam = null;
    });
  }

  _bindUI() {
    document.getElementById("btn-start-game").onclick = () => {
      this.audio.playClick();
      this.startLevel(this.levelManager.progress.unlockedUpTo || 1);
    };
    document.getElementById("btn-level-select").onclick = () => {
      this.audio.playClick();
      this.openLevelSelect();
    };
    document.getElementById("btn-levels-back").onclick = () => {
      this.audio.playClick();
      this.showScreen("menu");
    };
    document.getElementById("btn-how-to-play").onclick = () => {
      this.audio.playClick();
      this.openTutorial(false);
    };
    document.getElementById("btn-settings").onclick = () => {
      this.audio.playClick();
      this.returnScreen = "menu";
      this.showScreen("settings");
    };
    document.getElementById("btn-settings-close").onclick = () => {
      this.audio.playClick();
      this.showScreen(this.returnScreen);
    };
    document.getElementById("btn-credits").onclick = () => {
      this.audio.playClick();
      this.showScreen("credits");
    };
    document.getElementById("btn-credits-close").onclick = () => {
      this.audio.playClick();
      this.showScreen("menu");
    };
    document.getElementById("btn-menu-sound").onclick = () => this.toggleMute();

    // Settings
    document.getElementById("btn-set-mute").onclick = () => this.toggleMute();
    document.getElementById("range-master-vol").oninput = (e) => {
      const v = Number(e.target.value);
      document.getElementById("val-master-vol").textContent = `${v}%`;
      this.audio.setVolumes({ master: v / 100 });
    };
    document.getElementById("range-sfx-vol").oninput = (e) => {
      const v = Number(e.target.value);
      document.getElementById("val-sfx-vol").textContent = `${v}%`;
      this.audio.setVolumes({ sfx: v / 100 });
    };
    document.getElementById("range-amb-vol").oninput = (e) => {
      const v = Number(e.target.value);
      document.getElementById("val-amb-vol").textContent = `${v}%`;
      this.audio.setVolumes({ ambient: v / 100 });
    };
    document.getElementById("btn-reset-progress").onclick = () => {
      this.audio.playClick();
      this.levelManager.resetProgress();
      this._refreshMenuSummary();
      document.getElementById("btn-reset-progress").textContent = "RESET DONE ✓";
      setTimeout(() => {
        document.getElementById("btn-reset-progress").textContent = "RESET SAVE";
      }, 1500);
    };

    // Tutorial nav
    document.getElementById("btn-tut-prev").onclick = () => {
      this.audio.playClick();
      this.setTutorialChapter(this.tutorialChapter - 1);
    };
    document.getElementById("btn-tut-next").onclick = () => {
      this.audio.playClick();
      this.setTutorialChapter(this.tutorialChapter + 1);
    };
    document.getElementById("btn-tutorial-skip").onclick = () => {
      this.audio.playClick();
      this.startLevel(this.levelManager.progress.unlockedUpTo || 1);
    };
    document.getElementById("btn-tut-play").onclick = () => {
      this.audio.playClick();
      this.startLevel(this.levelManager.progress.unlockedUpTo || 1);
    };
    document.getElementById("btn-tutorial-close").onclick = () => {
      this.audio.playClick();
      this.showScreen(this.returnScreen);
    };

    // Pause / Win / Victory / GameOver
    document.getElementById("btn-pause-resume").onclick = () => {
      this.audio.playClick();
      this.togglePause();
    };
    document.getElementById("btn-pause-restart").onclick = () => {
      this.audio.playClick();
      this.restartLevel();
    };
    document.getElementById("btn-pause-help").onclick = () => {
      this.audio.playClick();
      this.openTutorial(true);
    };
    document.getElementById("btn-pause-settings").onclick = () => {
      this.audio.playClick();
      this.returnScreen = "paused";
      this.showScreen("settings");
    };
    document.getElementById("btn-pause-menu").onclick = () => {
      this.audio.playClick();
      this.returnToMenu();
    };

    document.getElementById("btn-win-replay").onclick = () => {
      this.audio.playClick();
      this.restartLevel();
    };
    document.getElementById("btn-win-menu").onclick = () => {
      this.audio.playClick();
      this.returnToMenu();
    };
    document.getElementById("btn-win-next").onclick = () => {
      this.audio.playClick();
      if (this.currentLevelNum < 10) this.startLevel(this.currentLevelNum + 1);
      else this.showScreen("victory");
    };

    document.getElementById("btn-victory-levels").onclick = () => {
      this.audio.playClick();
      this.openLevelSelect();
    };
    document.getElementById("btn-victory-menu").onclick = () => {
      this.audio.playClick();
      this.returnToMenu();
    };

    document.getElementById("btn-gameover-retry").onclick = () => {
      this.audio.playClick();
      this.restartLevel();
    };
    document.getElementById("btn-gameover-menu").onclick = () => {
      this.audio.playClick();
      this.returnToMenu();
    };
  }

  toggleMute() {
    this.audio.init();
    this.audio.setMuted(!this.audio.muted);
    const label = this.audio.muted ? "OFF" : "ON";
    const icon = this.audio.muted ? "🔇" : "🔊";
    document.getElementById("menu-sound-label").textContent = label;
    document.getElementById("menu-sound-icon").textContent = icon;
    document.getElementById("btn-set-mute").textContent = `SOUND: ${label}`;
    document.getElementById("hud-btn-sound").textContent = icon;
  }

  showScreen(name) {
    const map = {
      menu: "screen-menu",
      levels: "screen-levels",
      tutorial: "screen-tutorial",
      settings: "screen-settings",
      credits: "screen-credits",
      paused: "screen-pause",
      win: "screen-win",
      victory: "screen-victory",
      gameover: "screen-gameover"
    };
    Object.values(map).forEach((id) => document.getElementById(id).classList.remove("active"));
    if (map[name]) document.getElementById(map[name]).classList.add("active");
    this.hud.show(["playing", "paused", "win", "gameover"].includes(name));
    this.state = name;
  }

  _refreshMenuSummary() {
    const p = this.levelManager.progress;
    const done = Object.keys(p.results).length;
    let stars = 0;
    let score = 0;
    Object.values(p.results).forEach((r) => {
      stars += r.stars || 0;
      score += r.score || 0;
    });
    document.getElementById("menu-progress-val").textContent = `${done} / 10`;
    document.getElementById("menu-stars-val").textContent = `${stars} / 30 ★`;
    document.getElementById("menu-score-val").textContent = score.toLocaleString();
    document.getElementById("btn-start-sub").textContent =
      done > 0 ? `Continue Level ${p.unlockedUpTo}` : "Begin Level 1";
  }

  openLevelSelect() {
    const grid = document.getElementById("levels-grid");
    grid.innerHTML = "";
    const p = this.levelManager.progress;
    this.levelManager.levels.forEach((lvl) => {
      const unlocked = lvl.num <= p.unlockedUpTo;
      const res = p.results[lvl.num];
      const card = document.createElement("button");
      card.className = `level-card${unlocked ? "" : " locked"}${res ? " completed" : ""}`;
      const starStr = res ? "★".repeat(res.stars) + "☆".repeat(3 - res.stars) : "☆☆☆";
      const badge = res ? `<span class="lc-status done">✓ BLOOMED</span>` : unlocked ? `<span class="lc-status">OPEN</span>` : `<span class="lc-status">🔒 LOCKED</span>`;
      card.innerHTML = `
        <div class="lc-top"><span class="lc-num">WING ${String(lvl.num).padStart(2, "0")}</span>${badge}</div>
        <div class="lc-name">${lvl.name}</div>
        <div class="lc-species">❀ ${lvl.speciesSummary}</div>
        <div class="lc-diff">${lvl.difficulty}</div>
        <div class="lc-stars">${starStr}</div>
        <div class="lc-meta"><span>${res ? `Score: ${res.score}` : "Unrestored"}</span><span>${res ? `${Math.round(res.bestTime)}s` : "--"}</span></div>
      `;
      if (unlocked) {
        card.onclick = () => {
          this.audio.playClick();
          this.startLevel(lvl.num);
        };
      }
      grid.appendChild(card);
    });
    this.showScreen("levels");
  }

  /* ==================== 8-CHAPTER INTERACTIVE TUTORIAL ==================== */
  openTutorial(fromPause) {
    this.returnScreen = fromPause ? "paused" : "menu";
    const chapters = this._getTutorialChapters();
    const tabsEl = document.getElementById("tutorial-tabs");
    const dotsEl = document.getElementById("tut-dots");
    tabsEl.innerHTML = "";
    dotsEl.innerHTML = "";

    chapters.forEach((ch, idx) => {
      const btn = document.createElement("button");
      btn.className = "tut-tab";
      btn.textContent = ch.tab;
      btn.onclick = () => {
        this.audio.playClick();
        this.setTutorialChapter(idx);
      };
      tabsEl.appendChild(btn);

      const dot = document.createElement("div");
      dot.className = "tut-dot";
      dot.onclick = () => this.setTutorialChapter(idx);
      dotsEl.appendChild(dot);
    });

    this.setTutorialChapter(0);
    this.showScreen("tutorial");
  }

  _getTutorialChapters() {
    return [
      {
        tab: "1. Objective",
        html: `<h3>Chapter 1: Game Objective</h3>
          <p>Welcome to the Grand Botanical Conservatory! Your task is to enlarge delicate pressed-flora blueprints onto towering plaster walls using brass pantograph linkages.</p>
          <ul>
            <li>Trace miniature flora patterns onto every botanical wall at the exact target scale.</li>
            <li>Simultaneously keep fragile resonant crystals balanced at the center of tilting beams.</li>
            <li>Conserve ink, energy, and resistance during drifting spore waves.</li>
          </ul>`
      },
      {
        tab: "2. Pantograph",
        html: `<h3>Chapter 2: Pantograph Mechanism</h3>
          <p>A pantograph uses hinged 4-bar brass arms to mechanically scale every motion of your tracing stylus onto the giant wall.</p>
          <ul>
            <li><strong>Scale Enlargement (W / S):</strong> Changes the enlargement multiplier (e.g. 1.5x to 3.0x).</li>
            <li><strong>Arm Angle Trim (A / D):</strong> Rotates linkage alignment so the enlarged nib matches the wall outline.</li>
            <li>Try the live enlargement slider on the right to see a miniature flower scale onto the wall!</li>
          </ul>`,
        demo: "pantograph"
      },
      {
        tab: "3. Tracing",
        html: `<h3>Chapter 3: Blueprint Tracing</h3>
          <p>Each miniature specimen contains numbered <strong>Reference Points</strong>.</p>
          <ul>
            <li>Move the stylus with <code>Arrow Keys</code> or <code>Mouse Drag</code> onto the pulsing golden reference node.</li>
            <li>Press <code>SPACE</code> to stamp that point onto the wall; press <code>Q</code> to jump to the next node.</li>
            <li>Inaccurate points (amber) can be re-traced after aligning scale/angle!</li>
          </ul>`,
        demo: "tracing"
      },
      {
        tab: "4. Crystal",
        html: `<h3>Chapter 4: Crystal Balancing</h3>
          <p>A fragile azure crystal rests atop a tilting mahogany balance beam.</p>
          <ul>
            <li>Gravity slides the crystal whenever the beam tilts away from 0°.</li>
            <li><strong>Mouse Drag</strong> on the beam (or click Tilt buttons / press <code>E</code>) to guide the crystal back to the green central safe zone.</li>
            <li>If the crystal slides off either edge, it shatters and the level fails!</li>
          </ul>`,
        demo: "crystal"
      },
      {
        tab: "5. Resources",
        html: `<h3>Chapter 5: Resource Management</h3>
          <p>Monitor four vital conservatory gauges on the right HUD:</p>
          <ul>
            <li><strong>Pantograph Energy:</strong> Powers scale/angle adjustments &amp; beam stabilizer pulses. Recharges gently in clear air.</li>
            <li><strong>Floral Ink:</strong> Spent when stamping wall points (costs more during spore contamination!).</li>
            <li><strong>Crystal Stability &amp; Spore Resistance:</strong> Keep crystals centered and avoid reckless tracing in spore clouds.</li>
            <li>Click glowing <strong>Conservatory Ampoules</strong> on the workbench to replenish resources!</li>
          </ul>`
      },
      {
        tab: "6. Spores",
        html: `<h3>Chapter 6: Spore Contamination</h3>
          <p>Periodic spore waves drift through the glasshouse.</p>
          <ul>
            <li>When the HUD flashes <strong>SPORE WARNING</strong> or <strong>HIGH CONTAMINATION</strong>, tracing accuracy drops and ink drains faster.</li>
            <li>Use spore peaks to rebalance your crystal or collect ampoules, then trace cleanly when <strong>SAFE AIRFLOW</strong> returns!</li>
          </ul>`,
        demo: "spores"
      },
      {
        tab: "7. Win & Lose",
        html: `<h3>Chapter 7: Winning and Losing</h3>
          <ul>
            <li><strong>Win:</strong> Bloom every Botanical Wall in the wing with high tracing accuracy while keeping crystals intact.</li>
            <li><strong>Lose:</strong> A crystal falls off its beam, Floral Ink or Resistance runs dry, or a storm timer expires.</li>
            <li><strong>Instant Retry:</strong> Press <code>R</code> at any time to restart cleanly.</li>
          </ul>`
      },
      {
        tab: "8. Controls",
        html: `<h3>Chapter 8: Complete Controls</h3>
          <div class="controls-grid">
            <div class="ctrl-item"><kbd>←</kbd><kbd>→</kbd> <span>Move stylus horizontally</span></div>
            <div class="ctrl-item"><kbd>↑</kbd><kbd>↓</kbd> <span>Move stylus vertically</span></div>
            <div class="ctrl-item"><kbd>A</kbd><kbd>D</kbd> <span>Adjust pantograph angle</span></div>
            <div class="ctrl-item"><kbd>W</kbd><kbd>S</kbd> <span>Change enlargement scale</span></div>
            <div class="ctrl-item"><kbd>SPACE</kbd> <span>Confirm / trace point</span></div>
            <div class="ctrl-item"><kbd>Q</kbd> <span>Switch reference point</span></div>
            <div class="ctrl-item"><kbd>E</kbd> <span>Stabilize beam / collect vial</span></div>
            <div class="ctrl-item"><kbd>TAB</kbd> <span>Switch pantograph station</span></div>
            <div class="ctrl-item"><kbd>Click</kbd> <span>Select stations &amp; pickups</span></div>
            <div class="ctrl-item"><kbd>Drag</kbd> <span>Move stylus &amp; balance beam</span></div>
            <div class="ctrl-item"><kbd>R</kbd> <span>Restart current level</span></div>
            <div class="ctrl-item"><kbd>P</kbd>/<kbd>ESC</kbd> <span>Pause / Main menu</span></div>
          </div>`
      }
    ];
  }

  setTutorialChapter(idx) {
    const chapters = this._getTutorialChapters();
    this.tutorialChapter = clamp(idx, 0, chapters.length - 1);
    const ch = chapters[this.tutorialChapter];

    document.getElementById("tutorial-content").innerHTML = ch.html;
    document.querySelectorAll(".tut-tab").forEach((el, i) => el.classList.toggle("active", i === this.tutorialChapter));
    document.querySelectorAll(".tut-dot").forEach((el, i) => el.classList.toggle("active", i === this.tutorialChapter));
    document.getElementById("btn-tut-prev").disabled = this.tutorialChapter === 0;
    document.getElementById("btn-tut-next").style.display = this.tutorialChapter === chapters.length - 1 ? "none" : "inline-flex";

    const ctrl = document.getElementById("tutorial-demo-controls");
    ctrl.innerHTML = "";
    if (ch.demo === "pantograph") {
      ctrl.innerHTML = `<label style="font-size:12px;">Scale: <strong id="tut-scale-lbl">${this.tutScale.toFixed(1)}x</strong>
        <input type="range" id="tut-scale-rng" min="14" max="28" value="${Math.round(this.tutScale * 10)}" /></label>`;
      document.getElementById("tut-scale-rng").oninput = (e) => {
        this.tutScale = Number(e.target.value) / 10;
        document.getElementById("tut-scale-lbl").textContent = `${this.tutScale.toFixed(1)}x`;
      };
    } else if (ch.demo === "tracing") {
      ctrl.innerHTML = `
        <button class="btn btn-sm btn-primary" id="tut-trace-btn">✒ Trace Next Point</button>
        <button class="btn btn-sm btn-secondary" id="tut-trace-rst">↻ Reset</button>`;
      document.getElementById("tut-trace-btn").onclick = () => {
        const next = this.tutTraced.findIndex((v) => !v);
        if (next >= 0) {
          this.tutTraced[next] = true;
          this.audio.playTracePoint(true);
        }
      };
      document.getElementById("tut-trace-rst").onclick = () => {
        this.tutTraced = [false, false, false, false];
      };
    } else if (ch.demo === "crystal") {
      ctrl.innerHTML = `
        <button class="btn btn-sm btn-secondary" id="tut-beam-l">⟲ Tilt Left</button>
        <button class="btn btn-sm btn-primary" id="tut-beam-c">⚖ Center</button>
        <button class="btn btn-sm btn-secondary" id="tut-beam-r">Tilt Right ⟳</button>`;
      document.getElementById("tut-beam-l").onclick = () => (this.tutBeamAngle = clamp(this.tutBeamAngle - 0.12, -0.35, 0.35));
      document.getElementById("tut-beam-c").onclick = () => {
        this.tutBeamAngle = 0;
        this.tutCrystalVel = 0;
      };
      document.getElementById("tut-beam-r").onclick = () => (this.tutBeamAngle = clamp(this.tutBeamAngle + 0.12, -0.35, 0.35));
    }
  }

  _drawTutorialDemo(dt) {
    const canvas = document.getElementById("tutorial-demo-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#123426";
    ctx.fillRect(0, 0, w, h);

    const ch = this._getTutorialChapters()[this.tutorialChapter];
    const mode = ch.demo || "pantograph";

    if (mode === "crystal") {
      this.tutCrystalVel += 220 * Math.sin(this.tutBeamAngle) * dt;
      this.tutCrystalVel *= Math.pow(0.3, dt);
      this.tutCrystalPos = clamp(this.tutCrystalPos + this.tutCrystalVel * dt, -90, 90);

      ctx.save();
      ctx.translate(w * 0.5, 190);
      ctx.rotate(this.tutBeamAngle);
      ctx.fillStyle = "rgba(76, 201, 131, 0.3)";
      ctx.fillRect(-35, -8, 70, 14);
      ctx.fillStyle = "#7a4e30";
      ctx.fillRect(-100, -5, 200, 10);
      ctx.fillStyle = Math.abs(this.tutCrystalPos) > 60 ? "#ff6262" : "#68e1fd";
      ctx.beginPath();
      ctx.moveTo(this.tutCrystalPos, -32);
      ctx.lineTo(this.tutCrystalPos + 10, -16);
      ctx.lineTo(this.tutCrystalPos, -4);
      ctx.lineTo(this.tutCrystalPos - 10, -16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (mode === "spores") {
      const wave = Math.sin(this.globalTime * 1.4) * 0.5 + 0.5;
      ctx.fillStyle = wave > 0.55 ? "#b597e8" : "#6be39f";
      ctx.font = "700 13px Consolas, monospace";
      ctx.fillText(wave > 0.55 ? "SPORE WAVE ACTIVE — WAIT!" : "SAFE AIRFLOW — TRACE NOW!", 22, 32);
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 52 + this.globalTime * (40 + wave * 80)) % (w + 40)) - 20;
        const sy = 70 + ((i * 37) % 190);
        ctx.fillStyle = `rgba(181, 151, 232, ${0.25 + wave * 0.6})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 3 + wave * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // Pantograph / Tracing demo
    const mx = 100;
    const my = 175;
    const wx = 305;
    const wy = 150;
    const sc = mode === "tracing" ? 2.0 : this.tutScale;

    // Mini card
    ctx.fillStyle = "#f2ead6";
    ctx.fillRect(mx - 42, my - 42, 84, 84);
    // Wall
    ctx.fillStyle = "#f5efe0";
    ctx.fillRect(wx - 90, wy - 95, 180, 190);

    const pts = [
      { x: 0, y: -22 },
      { x: 20, y: 0 },
      { x: 0, y: 22 },
      { x: -20, y: 0 }
    ];

    // Draw mini flower & enlarged flower
    pts.forEach((p, idx) => {
      ctx.fillStyle = mode === "tracing" && this.tutTraced[idx] ? "#2e9c64" : "#f27da4";
      ctx.beginPath();
      ctx.arc(mx + p.x, my + p.y, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(wx + p.x * sc, wy + p.y * sc, 4 * sc * 0.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Brass arm linking mini -> wall
    const animIdx = Math.floor(this.globalTime * 1.3) % 4;
    const ap = pts[animIdx];
    PantographArm.drawBar(ctx, 40, 240, mx + ap.x, my + ap.y, 4);
    PantographArm.drawBar(ctx, mx + ap.x, my + ap.y, wx + ap.x * sc, wy + ap.y * sc, 4);
  }

  /* ==================== LEVEL LIFECYCLE ==================== */
  startLevel(levelNum) {
    this.audio.init();
    this.currentLevelNum = levelNum;
    const cfg = this.levelManager.getLevel(levelNum);
    this.currentLevelCfg = cfg;

    this.stations = [];
    this.beams = [];
    cfg.stations.forEach((scfg) => {
      const bp = new Blueprint(scfg.blueprint);
      const panto = new Pantograph(scfg.pantograph, bp);
      const tracer = new BlueprintTracer(panto, bp);
      const wall = new DrawingWall(panto, bp, tracer, cfg.stations.length === 3 ? 210 : 240, 225);
      let beam = null;
      if (scfg.beam) {
        beam = new BalanceBeam(scfg.beam);
        this.beams.push(beam);
      }
      this.stations.push({ id: scfg.id, blueprint: bp, pantograph: panto, tracer, wall, beam });
    });

    this.resources = new ResourceManager(cfg.resources);
    this.spores = new SporeSystem(cfg.spores);
    this.activeStationIdx = 0;
    this.elapsedTime = 0;
    this.liveScore = 0;

    this.hud.setupLevel(cfg);
    this.hud.update();
    this.showScreen("playing");
  }

  restartLevel() {
    this.startLevel(this.currentLevelNum);
  }

  returnToMenu() {
    this._refreshMenuSummary();
    this.showScreen("menu");
  }

  togglePause() {
    if (this.state === "playing") this.showScreen("paused");
    else if (this.state === "paused") this.showScreen("playing");
  }

  getActiveStation() {
    return this.stations[this.activeStationIdx] || this.stations[0] || null;
  }

  getActiveBeam() {
    const st = this.getActiveStation();
    if (st && st.beam) return st.beam;
    return this.beams[0] || null;
  }

  getOverallAccuracy() {
    if (!this.stations.length) return 1;
    const sum = this.stations.reduce((acc, s) => acc + s.tracer.getAverageAccuracy(), 0);
    return sum / this.stations.length;
  }

  adjustActiveScale(delta) {
    const st = this.getActiveStation();
    if (!st) return;
    st.pantograph.adjustScale(delta);
    this.resources.consumeAdjustment();
    this.audio.playMechanicalAdjust();
  }

  adjustActiveAngle(delta) {
    const st = this.getActiveStation();
    if (!st) return;
    st.pantograph.adjustAngle(delta);
    this.resources.consumeAdjustment();
    this.audio.playMechanicalAdjust();
  }

  tiltActiveBeam(deltaRad) {
    const b = this.getActiveBeam();
    if (!b) return;
    b.tilt(deltaRad);
    this.audio.playCrystalMove();
  }

  cycleRefPoint() {
    const st = this.getActiveStation();
    if (!st) return;
    st.tracer.selectNextPoint();
    this.audio.playClick();
  }

  interactMechanism() {
    // 1. Collect pickup if available
    const picked = this.resources.collectFirstAvailable();
    if (picked) {
      this.audio.playResourceCollect();
    }
    // 2. Stabilize beams using small amount of Pantograph Energy
    if (this.resources.energy >= 4) {
      this.resources.energy = clamp(this.resources.energy - 3.5, 0, 100);
      this.beams.forEach((b) => b.stabilizePulse());
      this.audio.playCrystalMove();
    }
  }

  traceCurrentPoint() {
    const st = this.getActiveStation();
    if (!st || st.tracer.completed) return;

    if (this.resources.ink <= 0) {
      this._triggerGameOver("Floral Ink exhausted before completing the botanical blueprint.");
      return;
    }

    const res = st.tracer.attemptTrace(this.spores.intensity);
    if (!res.success) {
      this.audio.playSporeContamination();
      return;
    }

    this.resources.consumeTrace(this.spores.intensity);
    this.audio.playTracePoint(res.accuracy >= 0.72);
    this.liveScore += Math.round(120 * res.accuracy);

    if (this.spores.intensity >= 0.55) {
      this.audio.playSporeContamination();
    }

    if (res.completedNow) {
      this.audio.playBlueprintComplete();
      // Auto-select next incomplete station if multi-wall
      const nextIdx = this.stations.findIndex((s) => !s.tracer.completed);
      if (nextIdx >= 0) {
        this.activeStationIdx = nextIdx;
      } else {
        this._triggerLevelWin();
      }
    }
  }

  _handleKeyDown(code) {
    if (code === "Escape") {
      if (this.state === "playing" || this.state === "paused") this.returnToMenu();
      else if (["levels", "tutorial", "settings", "credits"].includes(this.state)) {
        this.showScreen(this.returnScreen === "paused" ? "paused" : "menu");
      }
      return;
    }
    if (code === "KeyP" && (this.state === "playing" || this.state === "paused")) {
      this.togglePause();
      return;
    }
    if (this.state !== "playing") return;

    if (code === "KeyR") this.restartLevel();
    else if (code === "Space") this.traceCurrentPoint();
    else if (code === "KeyQ") this.cycleRefPoint();
    else if (code === "KeyE") this.interactMechanism();
    else if (code === "KeyW") this.adjustActiveScale(0.1);
    else if (code === "KeyS") this.adjustActiveScale(-0.1);
    else if (code === "KeyA") this.adjustActiveAngle(-2);
    else if (code === "KeyD") this.adjustActiveAngle(2);
    else if (code === "Tab" && this.stations.length > 1) {
      this.activeStationIdx = (this.activeStationIdx + 1) % this.stations.length;
      this.audio.playClick();
    }
  }

  _triggerLevelWin() {
    this.audio.playLevelComplete();
    const avgAcc = this.getOverallAccuracy();
    const accBonus = Math.round(avgAcc * 800);
    const resBonus = Math.round((this.resources.energy + this.resources.ink + this.resources.contaminationResist) * 4);
    const stabBonus = Math.round(this.resources.crystalStability * 6);
    const timeBonus = Math.max(0, Math.round((180 - this.elapsedTime) * 5));
    const finalScore = this.liveScore + accBonus + resBonus + stabBonus + timeBonus;

    let stars = 1;
    if (avgAcc >= 0.8 && this.resources.crystalStability >= 55) stars = 2;
    if (avgAcc >= 0.88 && this.resources.crystalStability >= 72 && this.resources.ink >= 20) stars = 3;

    this.levelManager.recordCompletion(this.currentLevelNum, stars, finalScore, this.elapsedTime);

    if (this.currentLevelNum === 10) {
      document.getElementById("victory-stars").textContent = `${this._totalStars()} / 30 ★`;
      document.getElementById("victory-summary").innerHTML = `
        <div class="score-row"><span>All Botanical Wings</span><span class="mono">10 / 10 BLOOMED</span></div>
        <div class="score-row"><span>Final Accuracy</span><span class="mono">${Math.round(avgAcc * 100)}%</span></div>
        <div class="score-row total"><span>FINAL SCORE</span><span class="mono">${finalScore.toLocaleString()}</span></div>
      `;
      this.showScreen("victory");
      return;
    }

    document.getElementById("win-sector-label").textContent = `WING ${String(this.currentLevelNum).padStart(2, "0")} RESTORED`;
    document.getElementById("win-title").textContent = `${this.currentLevelCfg.name} COMPLETE`;
    document.getElementById("win-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    document.getElementById("win-breakdown").innerHTML = `
      <div class="score-row"><span>Tracing Accuracy</span><span class="mono">${Math.round(avgAcc * 100)}% (+${accBonus})</span></div>
      <div class="score-row"><span>Crystal Stability</span><span class="mono">${Math.round(this.resources.crystalStability)}% (+${stabBonus})</span></div>
      <div class="score-row"><span>Resources Remaining</span><span class="mono">+${resBonus}</span></div>
      <div class="score-row"><span>Completion Time</span><span class="mono">${this.elapsedTime.toFixed(1)}s (+${timeBonus})</span></div>
      <div class="score-row total"><span>TOTAL SCORE</span><span class="mono">${finalScore.toLocaleString()}</span></div>
    `;
    this.showScreen("win");
  }

  _totalStars() {
    return Object.values(this.levelManager.progress.results).reduce((a, r) => a + (r.stars || 0), 0);
  }

  _triggerGameOver(reason) {
    this.audio.playGameOver();
    document.getElementById("gameover-reason").textContent = reason;
    this.showScreen("gameover");
  }

  _loop(ts) {
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    this.globalTime += dt;

    this._update(dt);
    this._render();
    if (this.state === "tutorial") this._drawTutorialDemo(dt);

    requestAnimationFrame((t) => this._loop(t));
  }

  _update(dt) {
    this.environment.update(dt);

    if (this.state !== "playing") return;

    this.elapsedTime += dt;
    this.spores.update(dt);

    // Continuous stylus movement via Arrow keys
    const st = this.getActiveStation();
    if (st) {
      const speed = 78;
      let mx = 0;
      let my = 0;
      if (this.keys.has("ArrowLeft")) mx -= speed * dt;
      if (this.keys.has("ArrowRight")) mx += speed * dt;
      if (this.keys.has("ArrowUp")) my -= speed * dt;
      if (this.keys.has("ArrowDown")) my += speed * dt;
      if (mx !== 0 || my !== 0) {
        st.pantograph.moveStylus(mx, my);
        this.resources.consumeMovement(dt);
        this.audio.playPantographMove();
      }
    }

    // Update walls & beams
    for (const s of this.stations) {
      s.wall.update(dt);
    }

    let stabSum = 0;
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      const isAct = b === this.getActiveBeam();
      b.update(dt, isAct, this.spores.intensity);
      stabSum += b.getStabilityPct();
      if (b.isWarning()) this.audio.playCrystalWarning();
      if (b.crystal.shattered) {
        this._triggerGameOver("A fragile crystal slid off its balance beam and shattered!");
        return;
      }
    }

    const avgStab = this.beams.length ? stabSum / this.beams.length : 100;
    this.resources.update(dt, this.spores.intensity, avgStab, false);

    if (this.resources.contaminationResist <= 0) {
      this._triggerGameOver("Spore contamination overwhelmed the conservatory workstation!");
      return;
    }
    if (this.resources.ink <= 0 && this.stations.some((s) => !s.tracer.completed)) {
      this._triggerGameOver("Floral Ink was completely exhausted before finishing all blueprints.");
      return;
    }
    if (this.currentLevelCfg.timeLimit > 0 && this.elapsedTime >= this.currentLevelCfg.timeLimit) {
      this._triggerGameOver("Conservatory restoration timer expired!");
      return;
    }

    this.hud.update();
  }

  _render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.save();
    ctx.translate(this.viewTransform.offsetX, this.viewTransform.offsetY);
    ctx.scale(this.viewTransform.scale, this.viewTransform.scale);

    const inPlay = ["playing", "paused", "win", "victory", "gameover"].includes(this.state) && this.currentLevelCfg;
    const palette = inPlay ? this.currentLevelCfg.palette : {};

    this.environment.draw(ctx, palette, this.state === "victory");

    if (inPlay) {
      // Botanical drawing walls & miniature specimen cards
      this.stations.forEach((s, idx) => {
        s.wall.drawWallSurface(ctx, idx === this.activeStationIdx, this.spores.intensity);
        s.wall.drawMiniatureCard(ctx, idx === this.activeStationIdx);
      });

      // Pantograph linkages
      this.stations.forEach((s, idx) => {
        s.pantograph.draw(ctx, idx === this.activeStationIdx);
      });

      // Balance beams & crystal payloads
      const activeBeam = this.getActiveBeam();
      this.beams.forEach((b) => b.draw(ctx, b === activeBeam));

      // Collectible resource ampoules
      this.resources.drawPickups(ctx, this.globalTime);

      // Spore drift layer
      this.spores.draw(ctx);
    } else {
      // Animated conservatory menu backdrop spores & centerpiece
      this.spores.enabled = true;
      this.spores.baseIntensity = 0.12;
      this.spores.update(0.016);
      this.spores.draw(ctx);
    }

    ctx.restore();
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.HerbariumGame = new GameManager();
});
