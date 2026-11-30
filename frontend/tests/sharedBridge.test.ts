import { afterEach, describe, expect, it, vi } from 'vitest';
import { isRecord, isNonnegativeSafeInteger, isUnsignedDecimal, isSignedDecimal, isHyphenatedGuid } from '../src/bridge/guards';
import { sendVersionedIntent, subscribeWebViewMessage } from '../src/bridge/transport';
import { send } from '../src/blackjack/bridge';
import type { TableSnapshot } from '../src/blackjack/bridge';
import { sendReelsIntent } from '../src/reels/bridge';
import type { ReelsSnapshot } from '../src/reels/bridge';
import { issueMemoryIntent } from '../src/lounge/memoryBridge';

afterEach(() => vi.unstubAllGlobals());
describe('shared bridge primitives', () => {
  it('preserves the existing type and decimal bounds', () => {
    expect(isRecord({})).toBe(true);
    for (const value of [null, [], 1, 'x', undefined]) expect(isRecord(value)).toBe(false);
    for (const value of [-1, 1.5, Infinity, NaN, Number.MAX_SAFE_INTEGER+1, '1']) expect(isNonnegativeSafeInteger(value)).toBe(false);
    expect(isNonnegativeSafeInteger(Number.MAX_SAFE_INTEGER)).toBe(true);
    const long = '1.' + '1'.repeat(28);
    expect(isUnsignedDecimal(long)).toBe(true);
    expect(isSignedDecimal('-'+long)).toBe(true);
    for (const value of ['01', '.1', '1.', '1e2', '1,5', long+'1', 1]) {
      expect(isUnsignedDecimal(value)).toBe(false);
      expect(isSignedDecimal(value)).toBe(false);
    }
    expect(isUnsignedDecimal('-1')).toBe(false);
    expect(isHyphenatedGuid('AABBCCDD-1234-1234-1234-112233445566')).toBe(true);
    expect(isHyphenatedGuid('aabbccdd123412341234112233445566')).toBe(false);
  });
  it('preserves native command envelopes and request correlation across modes', () => {
    const postMessage = vi.fn();
    const id = 'aabbccdd-1234-1234-1234-112233445566';
    vi.stubGlobal('window', { chrome: { webview: { postMessage } } });
    vi.stubGlobal('crypto', { randomUUID: () => id });
    const envelope = {version:1,session:'session',expectedRevision:7,requestId:id};
    expect(send({session:'session',revision:7} as TableSnapshot,{action:'Hit'})).toBe(id);
    expect(postMessage).toHaveBeenLastCalledWith({...envelope,type:'blackjack.command',action:'Hit'});
    expect(sendReelsIntent({session:'session',revision:7} as ReelsSnapshot,{action:'spin'})).toBe(id);
    expect(postMessage).toHaveBeenLastCalledWith({...envelope,type:'reels.command',action:'spin'});
    expect(issueMemoryIntent('session',7,{action:'memory.flip',index:2})).toBe(id);
    expect(postMessage).toHaveBeenLastCalledWith({...envelope,type:'lounge.memory.command',action:'memory.flip',index:2});
    vi.stubGlobal('window', {});
    expect(sendVersionedIntent('test.command','session',7,{action:'noop'})).toBe(id);
  });
  it('removes the original listener from its original host even after host replacement', () => {
    const first = {postMessage:vi.fn(),addEventListener:vi.fn(),removeEventListener:vi.fn()};
    const second = {postMessage:vi.fn(),addEventListener:vi.fn(),removeEventListener:vi.fn()};
    vi.stubGlobal('window',{chrome:{webview:first}});
    const listener = vi.fn();
    const dispose = subscribeWebViewMessage(listener);
    expect(first.addEventListener).toHaveBeenCalledWith('message',listener);
    vi.stubGlobal('window',{chrome:{webview:second}});
    dispose();
    expect(first.removeEventListener).toHaveBeenCalledWith('message',listener);
    expect(second.removeEventListener).not.toHaveBeenCalled();
    vi.stubGlobal('window',{});
    expect(()=>subscribeWebViewMessage(listener)()).not.toThrow();
  });
});
