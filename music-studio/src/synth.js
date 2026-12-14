/**
 * Zero-dependency Web Audio Minecraft Note Block synthesizer.
 * Synthesizes authentic per-instrument timbres (Harp, Bass, Bit, Pling, Guitar,
 * Flute, Bell, Chime, Iron Xylophone, Banjo, Kick, Snare, Hi-Hat) on exact
 * 20 TPS compiled timestamps.
 */

import { INSTRUMENTS } from './midi.js';

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class NoteBlockPlayer {
  constructor() {
    this.ctx = null;
    this.noiseBuf = null;
    this.master = null;
    this.playing = false;
    this.loop = true;
    this.events = [];
    this.durationSec = 1;
    this.startAudioTime = 0;
    this.offsetSec = 0;
    this.nextIndex = 0;
    this.timerId = null;
    this.onProgress = null;
    this.onStop = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;
      this.master.connect(this.ctx.destination);

      // Shared white-noise buffer for snare & hi-hat
      const len = Math.floor(this.ctx.sampleRate * 0.25);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  load(events, durationSec) {
    const wasPlaying = this.playing;
    this.stop(false);
    this.events = events || [];
    this.durationSec = Math.max(0.5, durationSec || 1);
    this.offsetSec = 0;
    if (wasPlaying) this.play(0);
  }

  triggerNote(instrumentId, noteVal, when) {
    this.ensureContext();
    const ctx = this.ctx;
    const t = Math.max(ctx.currentTime, when);
    const inst = INSTRUMENTS[instrumentId] || INSTRUMENTS.harp;

    if (instrumentId === 'basedrum') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      gain.gain.setValueAtTime(0.65, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.2);
      return;
    }

    if (instrumentId === 'snare') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 1800;
      filt.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(filt).connect(gain).connect(this.master);
      src.start(t);
      src.stop(t + 0.16);
      return;
    }

    if (instrumentId === 'hat') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.value = 6500;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(filt).connect(gain).connect(this.master);
      src.start(t);
      src.stop(t + 0.07);
      return;
    }

    const freq = midiToFreq(inst.baseMidi + noteVal);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    let wave = 'triangle';
    let decay = 0.48;
    let peak = 0.30;

    switch (instrumentId) {
      case 'bass':
        wave = 'triangle'; decay = 0.55; peak = 0.42; break;
      case 'bit':
        wave = 'square'; decay = 0.28; peak = 0.16; break;
      case 'pling':
        wave = 'triangle'; decay = 0.65; peak = 0.30; break;
      case 'guitar':
        wave = 'sawtooth'; decay = 0.42; peak = 0.16; break;
      case 'flute':
        wave = 'sine'; decay = 0.45; peak = 0.28; break;
      case 'bell':
      case 'chime':
        wave = 'sine'; decay = 0.85; peak = 0.24; break;
      case 'iron_xylophone':
        wave = 'sine'; decay = 0.45; peak = 0.26; break;
      case 'banjo':
        wave = 'sawtooth'; decay = 0.30; peak = 0.15; break;
      default: // harp
        wave = 'triangle'; decay = 0.50; peak = 0.30; break;
    }

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);

    // Gentle low-pass on brighter waves so chords stay warm like Minecraft Note Blocks
    let lastNode = osc;
    if (wave === 'sawtooth' || wave === 'square') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(wave === 'square' ? 2800 : 2100, t);
      osc.connect(lp);
      lastNode = lp;
    }

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + decay);

    lastNode.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + decay + 0.03);
  }

  getCurrentSec() {
    if (!this.playing || !this.ctx) return this.offsetSec;
    return Math.max(0, this.ctx.currentTime - this.startAudioTime);
  }

  play(fromSec = null) {
    this.ensureContext();
    if (fromSec !== null) this.offsetSec = Math.max(0, Math.min(this.durationSec, fromSec));
    if (this.offsetSec >= this.durationSec) this.offsetSec = 0;

    this.playing = true;
    this.startAudioTime = this.ctx.currentTime - this.offsetSec;
    this.nextIndex = 0;
    while (this.nextIndex < this.events.length && this.events[this.nextIndex].timeSec < this.offsetSec - 0.005) {
      this.nextIndex++;
    }

    clearInterval(this.timerId);
    const schedule = () => {
      if (!this.playing) return;
      const now = this.ctx.currentTime;
      const curSec = now - this.startAudioTime;
      const lookAhead = 0.14;

      while (
        this.nextIndex < this.events.length &&
        this.events[this.nextIndex].timeSec <= curSec + lookAhead
      ) {
        const ev = this.events[this.nextIndex++];
        this.triggerNote(ev.instrument, ev.noteVal, this.startAudioTime + ev.timeSec);
      }

      if (curSec >= this.durationSec + 0.6) {
        if (this.loop) {
          this.offsetSec = 0;
          this.startAudioTime = this.ctx.currentTime;
          this.nextIndex = 0;
        } else {
          this.stop(true);
          return;
        }
      }

      if (this.onProgress) this.onProgress(Math.min(this.durationSec, curSec));
    };

    schedule();
    this.timerId = setInterval(schedule, 30);
  }

  pause() {
    if (!this.playing) return;
    this.offsetSec = this.getCurrentSec();
    this.playing = false;
    clearInterval(this.timerId);
    this.timerId = null;
  }

  stop(notify = true) {
    this.playing = false;
    this.offsetSec = 0;
    this.nextIndex = 0;
    clearInterval(this.timerId);
    this.timerId = null;
    if (notify && this.onStop) this.onStop();
  }
}
