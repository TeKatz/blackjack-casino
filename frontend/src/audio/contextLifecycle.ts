/** Presentation audio remains optional. Never let a device failure block a game. */
export function resumeOptionalAudio(context: AudioContext): void {
  if (context.state !== 'suspended') return;
  void context.resume().catch(() => undefined);
}
export function closeOptionalAudio(context: AudioContext | null): void {
  if (!context) return;
  void context.close().catch(() => undefined);
}
