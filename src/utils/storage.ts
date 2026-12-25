import type { SkyConfig } from '../types/surprise';

export const STORAGE_KEY = 'sky_surprise_config_v3';

export const DEFAULT_SKY_CONFIG: SkyConfig = {
  greetingTitle: 'To my dear ❣️',
  skySubtitle: 'في سما معمولة لينا إحنا الاتنين',
  password: '21/12',
  unlockButtonLabel: 'افتح السما',
  constellationTitle: 'نوّر نجومنا',
  tapPrompt: 'دوس على أي نجمة',
  messages: [
    'أول مرة اتكلمنا، ماكنتش أعرف إنك هتبقى يومي كله',
    'ضحكتك بتصلّح أي يوم وحش',
    'بحب إنك فاكر تفاصيلي الصغيرة',
    'حتى سكوتنا سوا حلو',
    'إنت أول حد عايز أحكيله',
    'معاك بحس إني في بيتي',
    'خناقاتنا بتخلص، وإحنا لأ',
    'لسه بفرح لما اسمك يظهر على موبايلي',
    'عايز أعمل معاك ذكريات أكتر',
    'ولو الزمن رجع، هختارك تاني',
  ],
  finalHeadline: 'من بين كل النجوم، اخترتك إنت ❤️',
  finalQuestion: 'سنة 2027 لينا سوا؟',
  yesButtonOne: 'أكيد',
  yesButtonTwo: 'طبعاً',
  acceptedMessage: 'كل سنة وإحنا سوا ❤️',
};

export function normalizeInput(value: string): string {
  return value.trim().toLowerCase();
}

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function sanitizeConfig(raw: Partial<SkyConfig>): SkyConfig {
  const messages =
    Array.isArray(raw.messages) && raw.messages.length === 10
      ? raw.messages.map((m, i) =>
          typeof m === 'string' && m.trim() ? m : DEFAULT_SKY_CONFIG.messages[i]
        )
      : DEFAULT_SKY_CONFIG.messages;

  return {
    greetingTitle: raw.greetingTitle?.trim() || DEFAULT_SKY_CONFIG.greetingTitle,
    skySubtitle: raw.skySubtitle?.trim() || DEFAULT_SKY_CONFIG.skySubtitle,
    password: raw.password?.trim() || DEFAULT_SKY_CONFIG.password,
    unlockButtonLabel: raw.unlockButtonLabel?.trim() || DEFAULT_SKY_CONFIG.unlockButtonLabel,
    constellationTitle: raw.constellationTitle?.trim() || DEFAULT_SKY_CONFIG.constellationTitle,
    tapPrompt: raw.tapPrompt?.trim() || DEFAULT_SKY_CONFIG.tapPrompt,
    messages,
    finalHeadline: raw.finalHeadline?.trim() || DEFAULT_SKY_CONFIG.finalHeadline,
    finalQuestion: raw.finalQuestion?.trim() || DEFAULT_SKY_CONFIG.finalQuestion,
    yesButtonOne: raw.yesButtonOne?.trim() || DEFAULT_SKY_CONFIG.yesButtonOne,
    yesButtonTwo: raw.yesButtonTwo?.trim() || DEFAULT_SKY_CONFIG.yesButtonTwo,
    acceptedMessage: raw.acceptedMessage?.trim() || DEFAULT_SKY_CONFIG.acceptedMessage,
  };
}

export function loadSkyConfigFromHash(): SkyConfig | null {
  try {
    const hash = window.location.hash;
    if (!hash || !hash.includes('s=')) return null;
    const rawParam = hash.split('s=')[1]?.split('&')[0];
    if (!rawParam) return null;
    const parsed = JSON.parse(base64UrlToUtf8(rawParam)) as Partial<SkyConfig>;
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeConfig(parsed);
  } catch {
    return null;
  }
}

export function loadSkyConfig(): SkyConfig {
  const fromHash = loadSkyConfigFromHash();
  if (fromHash) return fromHash;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SKY_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SkyConfig>;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SKY_CONFIG;
    return sanitizeConfig(parsed);
  } catch {
    return DEFAULT_SKY_CONFIG;
  }
}

export function saveSkyConfig(config: SkyConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildSkyShareUrl(config: SkyConfig): string {
  const encoded = utf8ToBase64Url(JSON.stringify(config));
  return `${window.location.origin}${window.location.pathname}#s=${encoded}`;
}

// Gentle piano-like Web Audio notes for unlocking & lighting stars
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(ctx: AudioContext, freq: number, delay: number, duration: number, volume = 0.05) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  harmonic.type = 'triangle';
  harmonic.frequency.setValueAtTime(freq * 2, now);

  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(0.18, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  harmonic.connect(harmGain);
  harmGain.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  harmonic.start(now);
  osc.stop(now + duration + 0.05);
  harmonic.stop(now + duration + 0.05);
}

const STAR_SCALE = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.0, // G4
  440.0, // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0, // A5
];

export function playUnlockSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 329.63, 0, 1.0, 0.045);
  playTone(ctx, 493.88, 0.12, 1.1, 0.045);
  playTone(ctx, 659.25, 0.24, 1.3, 0.05);
}

export function playStarNote(stepIndex: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const freq = STAR_SCALE[Math.min(Math.max(stepIndex, 0), STAR_SCALE.length - 1)];
  playTone(ctx, freq, 0, 0.95, 0.055);
}

export function playHeartCompleteChord(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  [261.63, 329.63, 392.0, 523.25, 659.25].forEach((freq, i) => {
    playTone(ctx, freq, i * 0.09, 2.1, 0.04);
  });
}

export function playAcceptChord(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
    playTone(ctx, freq, i * 0.08, 2.2, 0.045);
  });
}
