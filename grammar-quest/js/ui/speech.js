// 英文の音声読み上げ（Web Speech API）。端末により利用できる音声が異なるため、
// en-US → en-GB → en-* の順に探し、なければブラウザ既定の音声を使う。
export class Speech {
  constructor(getSettings) {
    this.getSettings = getSettings;
    this.synth = globalThis.speechSynthesis ?? null;
    this.voice = null;
    if (this.synth) {
      this.#pickVoice();
      this.synth.addEventListener?.('voiceschanged', () => this.#pickVoice());
    }
  }

  get supported() { return !!this.synth && typeof SpeechSynthesisUtterance !== 'undefined'; }
  get enabled() { return this.supported && this.getSettings().speech; }

  #pickVoice() {
    const voices = this.synth.getVoices?.() ?? [];
    this.voice = voices.find(v => v.lang === 'en-US') ?? voices.find(v => v.lang === 'en-GB') ?? voices.find(v => v.lang?.startsWith('en')) ?? null;
  }

  /** @param {string} text @param {{slow?:boolean, repeat?:number}} opts */
  speak(text, { slow = false, repeat = 1 } = {}) {
    if (!this.enabled || !text) return;
    this.stop();
    const base = this.getSettings().speechRate ?? 1;
    for (let i = 0; i < repeat; i++) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = this.voice?.lang ?? 'en-US';
      if (this.voice) u.voice = this.voice;
      u.rate = slow ? base * 0.6 : base;
      this.synth.speak(u);
    }
  }

  stop() { if (this.synth) this.synth.cancel(); }
}
