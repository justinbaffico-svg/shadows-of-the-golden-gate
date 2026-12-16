export const SEAMS = [
  { time: 1.2, hz: 9000 },
  { time: 2.8, hz: 10000 },
  { time: 4.4, hz: 11000 },
] as const;
export const PROFILES = [
  { name: "Pier 43", signature: "Harbor bell + engine exhaust" },
  {
    name: "Presidio Battery Overlook",
    signature: "South Tower low B♭ + Mid-Span double blast + eucalyptus wind",
  },
  {
    name: "Alcatraz",
    signature: "North island horn + brick cistern reflections",
  },
] as const;
export type SpectralState = {
  time: number;
  hz: number;
  gain: number;
  notch: number;
  seams: number[];
  profile: number;
  solved: boolean;
  message: string;
};
export const initialSpectral = (): SpectralState => ({
  time: 0,
  hz: 2000,
  gain: 0,
  notch: 1000,
  seams: [],
  profile: 0,
  solved: false,
  message:
    "Inspect the high-frequency phase discontinuities, then recover the quiet location signature.",
});
export function tagSeam(s: SpectralState): SpectralState {
  const index = SEAMS.findIndex(
    (a) => Math.abs(a.time - s.time) < 0.11 && Math.abs(a.hz - s.hz) <= 250,
  );
  return index < 0
    ? { ...s, message: "Continuous harmonic structure here. No phase seam." }
    : {
        ...s,
        seams: [...new Set([...s.seams, index])],
        message: "Abrupt vertical phase discontinuity tagged above 8 kHz.",
      };
}
export function matchProfile(s: SpectralState): SpectralState {
  const solved =
    s.seams.length === 3 && s.gain === 24 && s.notch === 200 && s.profile === 1;
  return {
    ...s,
    solved,
    message: solved
      ? "Three synthetic seams; the recovered two-tone horn and eucalyptus signature match the Battery Overlook."
      : "Insufficient match. Recover all three seams and isolate the low-frequency background at +24 dB.",
  };
}
export const mel = (hz: number) => 2595 * Math.log10(1 + hz / 700);
export const frequencyY = (hz: number) => 260 * (1 - mel(hz) / mel(12000));
export const yFrequency = (y: number) =>
  700 * (10 ** (((1 - y / 260) * mel(12000)) / 2595) - 1);
export function spectralEnergy(time: number, hz: number) {
  const seam = SEAMS.some(
    (s) => Math.abs(time - s.time) < 0.08 && Math.abs(hz - s.hz) < 800,
  );
  if (seam) return 0.95;
  const harmonic = Math.abs((hz % 680) - 340) < 90 && hz < 7200;
  return harmonic
    ? 0.45 + 0.2 * Math.sin(time * 7)
    : 0.06 + 0.04 * Math.sin(time * 19 + hz * 0.02);
}
