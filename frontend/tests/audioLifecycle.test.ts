import { describe, expect, it, vi } from 'vitest';
import { closeOptionalAudio, resumeOptionalAudio } from '../src/audio/contextLifecycle';
describe('optional audio lifecycle', () => {
  it('only resumes suspended audio and tolerates missing or unavailable devices', async () => {
    const resume=vi.fn().mockRejectedValue(new Error('device unavailable'));
    const close=vi.fn().mockRejectedValue(new Error('device unavailable'));
    const context={state:'suspended',resume,close} as unknown as AudioContext;
    expect(()=>resumeOptionalAudio(context)).not.toThrow();
    expect(resume).toHaveBeenCalledTimes(1);
    const running={state:'running',resume,close} as unknown as AudioContext;
    resumeOptionalAudio(running);
    expect(resume).toHaveBeenCalledTimes(1);
    closeOptionalAudio(null);
    closeOptionalAudio(context);
    expect(close).toHaveBeenCalledTimes(1);
    await Promise.resolve();
  });
});
