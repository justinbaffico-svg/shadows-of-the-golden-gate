import { PUZZLE_PRESENTATION_CUE_IDS, type FoleySfxCueId, type FoleySfxSpec, type PuzzlePresentationCueId } from "../contracts/audio.js";
import { randomFor } from "./dsp.js";

type Material = "brass" | "porcelain" | "wood" | "paper" | "motor" | "arc" | "water" | "thunder" | "electric" | "trail";
interface FrictionPreset {
  material: "friction";
  highPass: number;
  lowPass: number;
  /** Start and length of each stroke as fractions of the authored cue duration. */
  strokes: readonly (readonly [number, number])[];
}
interface FoleyPreset { material: Material; hz: number; strikes: readonly number[]; noise: number; sweep?: number }
/** Strike offsets are fractions of the manifest duration; every cue has a distinct
 * material, resonant body and gesture. No downloaded samples or speech synthesis. */
export const FOLEY_PRESETS = {
  sfx_floorboard_creak_02: { material: "wood", hz: 165, strikes: [0, .34], noise: .2, sweep: -75 },
  sfx_locked_latch_rattle: { material: "brass", hz: 920, strikes: [0, .15, .32, .51, .7], noise: .35 },
  sfx_brass_key_unlock: { material: "brass", hz: 640, strikes: [0, .24, .58], noise: .22 },
  sfx_knife_switch_clunk: { material: "porcelain", hz: 1450, strikes: [0, .16], noise: .6 },
  sfx_glass_fuse_blow: { material: "porcelain", hz: 3800, strikes: [0, .09, .2], noise: .85 },
  sfx_electric_arc_buzz: { material: "arc", hz: 120, strikes: [0], noise: .8, sweep: 70 },
  sfx_dumbwaiter_pulley_glide: { material: "motor", hz: 180, strikes: [0], noise: .35, sweep: -45 },
  sfx_pocket_door_rumble: { material: "wood", hz: 72, strikes: [0, .24, .52, .78], noise: .7 },
  sfx_telegraph_paper_rustle: { material: "friction", highPass: 240, lowPass: 1300, strokes: [[0, .56], [.46, .54]] },
  sfx_wigwag_disc_click: { material: "brass", hz: 1800, strikes: [0], noise: .3 },
  sfx_cable_car_bell_single: { material: "brass", hz: 620, strikes: [0], noise: .04 },
  sfx_cable_car_bell_double: { material: "brass", hz: 620, strikes: [0, .32], noise: .04 },
  sfx_sourdough_timer_ding: { material: "brass", hz: 1760, strikes: [0], noise: .13 },
  sfx_coin_slot_clink: { material: "brass", hz: 2300, strikes: [0, .22, .45], noise: .18 },
  sfx_oracle_servo_whir: { material: "motor", hz: 310, strikes: [0], noise: .12, sweep: 600 },
  sfx_cannon_traverse_crank: { material: "motor", hz: 94, strikes: [0, .28, .53, .76], noise: .7, sweep: -25 },
  sfx_munition_grate_slam: { material: "brass", hz: 148, strikes: [0, .19], noise: .85 },
  sfx_sluice_wheel_groan: { material: "wood", hz: 82, strikes: [0, .4], noise: .6, sweep: 50 },
  sfx_stereoscope_thunder_transition: { material: "thunder", hz: 42, strikes: [0, .16, .38], noise: .9, sweep: -15 },
  sfx_camera_obscura_lens_slide: { material: "paper", hz: 750, strikes: [0, .55], noise: .6, sweep: 170 },
  sfx_safe_tumbler_click: { material: "brass", hz: 1050, strikes: [0, .18], noise: .24 },
  sfx_exposition_chime_harmonic: { material: "brass", hz: 523.25, strikes: [0, .13, .26, .39], noise: .02 },
  sfx_drone_strobe_ambush: { material: "motor", hz: 185, strikes: [0, .43], noise: .6, sweep: 320 },
  sfx_radar_crt_ping: { material: "brass", hz: 1320, strikes: [0], noise: 0 },
  sfx_synchroscope_breaker_lock: { material: "porcelain", hz: 320, strikes: [0, .08, .15], noise: .8 },
  sfx_gold_slug_water_plunge: { material: "water", hz: 720, strikes: [0, .12, .28, .5], noise: .7, sweep: -430 },
  sfx_triad_vault_interlock: { material: "motor", hz: 65, strikes: [0, .2, .4, .7], noise: .6, sweep: 30 },
  sfx_phone_ring_vintage: { material: "brass", hz: 784, strikes: [0, .17, .34, .64, .81], noise: .03 },
  sfx_notebook_pencil_jot: { material: "friction", highPass: 570, lowPass: 2050, strokes: [[0, .23], [.26, .17], [.47, .29], [.80, .20]] },
  // Travel vignette beds, rendered by `synthesizeTravel` rather than as struck material.
  sfx_wayfarer_ev_glide: { material: "electric", hz: 92, strikes: [0], noise: .25, sweep: 130 },
  sfx_coastal_trail_footsteps: { material: "trail", hz: 85, strikes: [.05, .28, .51, .74], noise: .85 },
} as const satisfies Record<Exclude<FoleySfxCueId, PuzzlePresentationCueId>, FoleyPreset | FrictionPreset>;

export function synthesizeFoley(context: BaseAudioContext, spec: FoleySfxSpec, variant = 0): AudioBuffer {
  if (isPuzzlePresentationCue(spec.cueId)) return synthesizePuzzlePresentation(context, spec.cueId, spec.durationMs / 1000, variant);
  const preset: FoleyPreset | FrictionPreset = FOLEY_PRESETS[spec.cueId as keyof typeof FOLEY_PRESETS];
  if (preset.material === "friction") return renderFriction(context, spec, preset);
  if (preset.material === "electric" || preset.material === "trail") return synthesizeTravel(context, spec.durationMs / 1000, preset, spec.cueId);
  return renderMaterial(context, spec.durationMs / 1000, preset, spec.cueId);
}

function renderFriction(context: BaseAudioContext, spec: FoleySfxSpec, preset: FrictionPreset): AudioBuffer {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * spec.durationMs / 1000), rate);
  const data = buffer.getChannelData(0), noise = randomFor(spec.cueId);
  const coefficient = (hz: number) => 1 - Math.exp(-2 * Math.PI * hz / rate);
  const high = coefficient(preset.highPass), low = coefficient(preset.lowPass);
  let bass = 0, mid = 0, soft = 0;
  for (let i = 0; i < data.length; i++) {
    const white = noise() * 2 - 1;
    bass += high * (white - bass);
    mid += low * (white - bass - mid);
    soft += low * (mid - soft);
    const position = i / (data.length - 1);
    let pressure = 0;
    for (const [start, length] of preset.strokes) {
      const x = (position - start) / length;
      if (x > 0 && x < 1) pressure += Math.sin(Math.PI * x) ** 2;
    }
    data[i] = .36 * soft * pressure;
  }
  return buffer;
}

/**
 * The two continuous travel sounds. `electric`: a motor tone gliding up from `hz` by `sweep`,
 * with a thin inverter whine and road noise, swelling in and out. `trail`: one surf swell with a
 * gritty footfall at each strike offset. `noise` sets the broadband share in both.
 */
export function synthesizeTravel(context: BaseAudioContext, duration: number, preset: FoleyPreset, seed: string): AudioBuffer {
  const rate = context.sampleRate, buffer = context.createBuffer(1, Math.ceil(duration * rate), rate);
  const samples = buffer.getChannelData(0), random = randomFor(seed);
  const electric = preset.material === "electric";
  let low = 0, grit = 0, phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate, x = i / samples.length, white = random() * 2 - 1;
    low += .03 * (white - low);
    grit += .35 * (white - grit);
    let value: number;
    if (electric) {
      phase += 2 * Math.PI * (preset.hz + (preset.sweep ?? 0) * x * x * (3 - 2 * x)) / rate;
      const motor = Math.sin(phase) + .4 * Math.sin(phase * 2) + .07 * Math.sin(phase * 11);
      value = (motor * (1 - preset.noise) + low * 4 * preset.noise) * Math.min(1, t / .25, (duration - t) / .4) * .45;
    } else {
      value = low * 1.4 * preset.noise * Math.sin(Math.PI * x) ** 2;
      for (const strike of preset.strikes) {
        const since = t - strike * duration;
        if (since < 0) continue;
        const crunch = (grit - low) * .9 * preset.noise;
        const thump = Math.sin(2 * Math.PI * preset.hz * since) * (1 - preset.noise) * 2;
        value += (crunch + thump) * Math.min(1, since / .006) * Math.exp(-since / .055);
      }
    }
    const edge = Math.max(0, Math.min(1, i / (rate * .008), (samples.length - 1 - i) / (rate * .02)));
    samples[i] = Math.tanh(value) * .5 * edge;
  }
  return buffer;
}

export function isPuzzlePresentationCue(cueId: string): cueId is PuzzlePresentationCueId {
  return (PUZZLE_PRESENTATION_CUE_IDS as readonly string[]).includes(cueId);
}

/** Peak sample level of each puzzle presentation cue, far under the 0.55 ceiling of other Foley. */
export const PUZZLE_PRESENTATION_PEAKS: Record<PuzzlePresentationCueId, number> = {
  sfx_puzzle_push_in_whoosh: .13,
  sfx_puzzle_panel_settle: .2,
  sfx_puzzle_panel_release: .11,
  sfx_puzzle_camera_return_whoosh: .09,
};

/**
 * The four puzzle push-in cues (docs/12 section 7). All are unpitched filtered noise with smooth
 * onsets (no sharp transient), normalised to a fixed quiet peak so they sit under the ambient bed
 * and recorded dialogue. `variant` seeds a small change to timing, filter range and level, so the
 * engine can re-render per play and repeated puzzle opens never sound identical.
 */
export function synthesizePuzzlePresentation(context: BaseAudioContext, cueId: PuzzlePresentationCueId, duration: number, variant = 0): AudioBuffer {
  const rate = context.sampleRate, buffer = context.createBuffer(1, Math.ceil(duration * rate), rate);
  const samples = buffer.getChannelData(0);
  const seed = `${cueId}:${variant}`, jitter = randomFor(`${seed}:params`), random = randomFor(`${seed}:noise`);
  const spread = (low: number, high: number) => low + jitter() * (high - low);
  const filterCoefficient = (hz: number) => 2 * Math.sin(Math.PI * Math.min(hz, rate * .2) / rate);
  const whoosh = cueId === "sfx_puzzle_push_in_whoosh" || cueId === "sfx_puzzle_camera_return_whoosh";
  if (whoosh) {
    const rising = cueId === "sfx_puzzle_push_in_whoosh";
    const from = rising ? spread(250, 340) : spread(620, 760), to = rising ? spread(560, 720) : spread(210, 280);
    const peakAt = rising ? spread(.55, .68) : spread(.32, .42);
    const flutterHz = spread(11, 19), flutterPhase = jitter() * Math.PI * 2, flutterDepth = spread(.12, .24);
    let low = 0, band = 0;
    for (let i = 0; i < samples.length; i++) {
      const x = i / samples.length, t = i / rate, white = random() * 2 - 1;
      const f = filterCoefficient(from * (to / from) ** x), damping = 1 / 1.1;
      low += f * band; const high = white - low - damping * band; band += f * high;
      // A raised-cosine swell skewed to peak at `peakAt`: no onset click, no hard tail.
      const warped = x <= peakAt ? .5 * x / peakAt : .5 + .5 * (x - peakAt) / (1 - peakAt);
      const swell = Math.sin(Math.PI * warped) ** 2;
      samples[i] = (band * .8 + low * .45) * swell * (1 + flutterDepth * Math.sin(2 * Math.PI * flutterHz * t + flutterPhase));
    }
  } else {
    const settle = cueId === "sfx_puzzle_panel_settle";
    const thumpHz = settle ? spread(150, 215) : spread(110, 160), tickHz = settle ? spread(1250, 1750) : spread(1700, 2300);
    const thumpAt = settle ? 0 : spread(.036, .05), tickAt = settle ? spread(.045, .062) : 0;
    const thumpDecay = settle ? spread(.024, .034) : spread(.02, .03), tickDecay = settle ? spread(.011, .016) : spread(.007, .011);
    const thumpGain = settle ? 1 : spread(.45, .6), tickGain = settle ? spread(.3, .45) : spread(.55, .75);
    const bodyHz = spread(300, 380), bodyGain = settle ? spread(.12, .2) : spread(.04, .08);
    const thumpF = filterCoefficient(thumpHz), tickF = filterCoefficient(tickHz);
    let thumpLow = 0, thumpBand = 0, tickLow = 0, tickBand = 0, bodyLow = 0, bodyBand = 0;
    const bodyF = filterCoefficient(bodyHz);
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate, white = random() * 2 - 1;
      // Low-passed noise bursts shaped by 4 ms ramps: a weighted thump and a soft latch tick.
      thumpLow += thumpF * (white - thumpLow);
      tickLow += tickF * (white - tickLow); tickBand += tickF * (tickLow - tickBand);
      const bodyHigh = white - bodyLow - bodyBand / 2.2; bodyBand += bodyF * bodyHigh; bodyLow += bodyF * bodyBand;
      const thumpT = t - thumpAt, tickT = t - tickAt;
      let value = 0;
      if (thumpT >= 0) value += thumpGain * thumpLow * 4 * Math.min(1, thumpT / .004) * Math.exp(-thumpT / thumpDecay);
      if (tickT >= 0) value += tickGain * (tickLow - tickBand) * 3 * Math.min(1, tickT / .003) * Math.exp(-tickT / tickDecay);
      // A damped, inharmonic brass-body shimmer behind the thump: noise-excited, so it has no pitch.
      if (thumpT >= 0) value += bodyGain * bodyBand * 3 * Math.min(1, thumpT / .005) * Math.exp(-thumpT / (thumpDecay * 1.6));
      samples[i] = value;
    }
  }
  // Soft edges first, then normalise, so the stated peak is the true peak of the finished cue.
  const fade = Math.max(1, Math.floor(rate * .012));
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    samples[i] = samples[i]! * Math.min(1, i / fade, (samples.length - 1 - i) / fade);
    peak = Math.max(peak, Math.abs(samples[i]!));
  }
  const scale = peak > 0 ? PUZZLE_PRESENTATION_PEAKS[cueId] * spread(.88, 1) / peak : 0;
  for (let i = 0; i < samples.length; i++) samples[i] = samples[i]! * scale;
  return buffer;
}

export function renderMaterial(context: BaseAudioContext, duration: number, preset: FoleyPreset, seed: string): AudioBuffer {
  const rate = context.sampleRate, buffer = context.createBuffer(1, Math.ceil(duration * rate), rate);
  const samples = buffer.getChannelData(0), random = randomFor(seed);
  let low = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate, white = random() * 2 - 1;
    low += .065 * (white - low);
    const noise = preset.material === "thunder" || preset.material === "wood" ? low * 3 : white - low;
    let value = 0;
    for (let j = 0; j < preset.strikes.length; j++) {
      const elapsed = t - preset.strikes[j]! * duration;
      if (elapsed < 0) continue;
      const fraction = elapsed / duration;
      const sustained = ["motor", "arc", "wood", "paper", "thunder"].includes(preset.material);
      const decay = Math.exp(-fraction * (sustained ? 5 : 9));
      const attack = Math.min(1, elapsed / .0025);
      const pitch = preset.hz * (seed.includes("chime") ? [1, 1.25, 1.5, 2][j % 4]! : 1);
      const phase = 2 * Math.PI * (pitch * elapsed + (preset.sweep ?? 0) * elapsed ** 2 / (2 * duration));
      const ring = preset.material === "brass" || preset.material === "porcelain"
        ? (Math.sin(phase) + .45 * Math.sin(phase * 2.756) + .2 * Math.sin(phase * 5.404)) / 1.65
        : (Math.sin(phase) + .3 * Math.sin(phase * 2)) / 1.3;
      const pulse = preset.material === "arc" ? .3 + .7 * Math.abs(Math.sin(2 * Math.PI * 60 * elapsed)) : 1;
      const texture = preset.material === "paper" ? .4 + .6 * Math.sin(elapsed * 67) ** 2 : 1;
      value += attack * decay * pulse * texture * (ring * (1 - preset.noise) + noise * preset.noise);
    }
    // Smooth boundaries; tanh limits coincident strikes without hard clipping.
    samples[i] = Math.tanh(value) * .55 * Math.min(1, (samples.length - 1 - i) / (rate * .018));
  }
  return buffer;
}

/** Locomotion has no canonical cue ID yet. Expose a separate surface API without
 * inventing IDs in the locked Stage 1 manifest. */
export type FootstepSurface = "wood" | "stone" | "metal" | "water";
export function synthesizeFootstep(context: BaseAudioContext, surface: FootstepSurface, variant = 0): AudioBuffer {
  const material: Material = { wood: "wood", stone: "porcelain", metal: "brass", water: "water" }[surface] as Material;
  return renderMaterial(context, .24, { material, hz: surface === "metal" ? 310 : 100, strikes: [0, .22], noise: .75 }, `step:${surface}:${variant}`);
}

/** Number of distinct pre-rendered player steps; the engine rotates through them. */
export const PLAYER_STEP_VARIANTS = 6;

/**
 * The sleuth's own Free-Roam footstep: a soft heel thump plus a short shoe scuff and a lighter
 * toe tap. Neutral on purpose (zones do not expose a floor surface yet). Each `variant` shifts
 * the thump pitch, scuff brightness, toe timing and level a little, so a walk never machine-guns.
 */
export function synthesizePlayerStep(context: BaseAudioContext, variant = 0): AudioBuffer {
  const duration = 0.14;
  const rate = context.sampleRate, buffer = context.createBuffer(1, Math.ceil(duration * rate), rate);
  const samples = buffer.getChannelData(0);
  const jitter = randomFor(`player-step:${variant}`);
  const heelCutoff = 210 + jitter() * 100;
  const scuffCutoff = 920 + jitter() * 600;
  const toeAt = 0.04 + jitter() * 0.025;
  const level = 0.8 + jitter() * 0.2;
  const random = randomFor(`player-step-noise:${variant}`);
  const coefficient = (hz: number) => 1 - Math.exp(-2 * Math.PI * hz / rate);
  const bassRate = coefficient(48);
  const heelRate = coefficient(heelCutoff);
  const scuffRate = coefficient(scuffCutoff);
  let bass = 0, heel = 0, scuff = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const white = random() * 2 - 1;
    bass += bassRate * (white - bass);
    heel += heelRate * (white - heel);
    scuff += scuffRate * (white - scuff);
    // A damped heel impact and softer scuff, both broadband so they do not ring at a pitch.
    const heelEnv = Math.min(1, t / 0.003) * Math.exp(-t / 0.023);
    let value = (2.2 * (heel - bass) + .5 * (scuff - heel)) * heelEnv;
    const toe = t - toeAt;
    if (toe >= 0) value += .85 * (scuff - heel) * Math.min(1, toe / 0.008) * Math.exp(-toe / 0.019);
    samples[i] = Math.tanh(value * level) * 0.5 * Math.min(1, (samples.length - 1 - i) / (rate * 0.012));
  }
  return buffer;
}
