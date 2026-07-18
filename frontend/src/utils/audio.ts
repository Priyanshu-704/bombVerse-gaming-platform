class AudioSynthEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;
  private volume: number = 0.5;

  private initContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setEnabled(val: boolean) {
    this.enabled = val;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
  }

  private playTone(freq: number, type: OscillatorType, duration: number, gainStart: number, gainEnd: number = 0) {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    
    gainNode.gain.setValueAtTime(gainStart * this.volume, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainEnd * this.volume), this.ctx.currentTime + duration);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  // Sound: Simple high-pitch click/pop
  public playClick() {
    this.playTone(600, 'sine', 0.08, 0.3);
  }

  // Sound: Subtle UI hover beep
  public playHover() {
    this.playTone(400, 'sine', 0.05, 0.1);
  }

  // Sound: Retro synth success chime
  public playCoin() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    
    notes.forEach((freq, index) => {
      const osc = this.ctx!.createOscillator();
      const gainNode = this.ctx!.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + index * 0.08);

      gainNode.gain.setValueAtTime(0.25 * this.volume, now + index * 0.08);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.08 + 0.15);

      osc.connect(gainNode);
      gainNode.connect(this.ctx!.destination);

      osc.start(now + index * 0.08);
      osc.stop(now + index * 0.08 + 0.15);
    });
  }

  // Sound: Low retro timer tick
  public playTick() {
    this.playTone(220, 'sine', 0.05, 0.4);
  }

  // Sound: Dramatic explosion sound using custom noise generation
  public playExplosion() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const duration = 1.2;

    // Buffer creation for white noise
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    // Lowpass filter to make noise sound deep and rumbling
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.exponentialRampToValueAtTime(10, now + duration);

    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(0.8 * this.volume, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    // Add a low oscillator boom for weight
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.linearRampToValueAtTime(30, now + 0.6);

    oscGain.gain.setValueAtTime(0.5 * this.volume, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);

    noise.start(now);
    noise.stop(now + duration);
    
    osc.start(now);
    osc.stop(now + 0.6);
  }

  // Sound: Upbeat celebratory victory tune
  public playVictory() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Arpeggio notes
    const notes = [
      { f: 523.25, d: 0.1 },  // C5
      { f: 587.33, d: 0.1 },  // D5
      { f: 659.25, d: 0.1 },  // E5
      { f: 783.99, d: 0.15 }, // G5
      { f: 659.25, d: 0.1 },  // E5
      { f: 783.99, d: 0.15 }, // G5
      { f: 1046.50, d: 0.4 }  // C6
    ];

    let delay = 0;
    notes.forEach((note) => {
      const osc = this.ctx!.createOscillator();
      const gainNode = this.ctx!.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.f, now + delay);

      gainNode.gain.setValueAtTime(0.3 * this.volume, now + delay);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + delay + note.d);

      osc.connect(gainNode);
      gainNode.connect(this.ctx!.destination);

      osc.start(now + delay);
      osc.stop(now + delay + note.d);
      
      delay += note.d * 0.8;
    });
  }
}

export const audioEngine = new AudioSynthEngine();
