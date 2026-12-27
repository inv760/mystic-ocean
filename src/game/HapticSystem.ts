const PATTERNS = {
  tap: 12, confirm: [20, 40, 20], nibble: 18, bite: [60, 40, 60], surge: 180,
  attack: [200, 60, 200, 60, 300], strain: 35, caught: [80, 50, 160],
  legendary: [100, 50, 100, 50, 100, 150, 500],
} as const;

export class HapticSystem {
  constructor(public enabled: boolean) {}

  play(name: keyof typeof PATTERNS): void {
    if (!this.enabled || !('vibrate' in navigator)) return;
    const p = PATTERNS[name];
    navigator.vibrate(typeof p === 'number' ? p : [...p]);
  }
}
