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
