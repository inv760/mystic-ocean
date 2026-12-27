const PATTERNS = { tap: 12, confirm: [20, 40, 20] } as const;

export class HapticSystem {
  constructor(public enabled: boolean) {}

  play(name: keyof typeof PATTERNS): void {
    if (!this.enabled || !('vibrate' in navigator)) return;
    const p = PATTERNS[name];
    navigator.vibrate(typeof p === 'number' ? p : [...p]);
  }
}
