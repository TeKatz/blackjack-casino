import {describe,expect,it} from 'vitest';
import {canvasBackingRatio} from '../src/layout/canvasResolution';

describe('fixed logical canvas backing density',()=>{
  it('scales the same logical wheel for FHD and QHD CSS dimensions',()=>{
    expect(canvasBackingRatio(520,520,1)).toBe(1);
    expect(canvasBackingRatio(520,650,1)).toBe(1.25);
    expect(canvasBackingRatio(520,866,1)).toBe(1.75);
  });
  it('bounds density, preserves device DPI, and handles hidden hosts',()=>{
    expect(canvasBackingRatio(520,866,2)).toBe(2);
    expect(canvasBackingRatio(520,300,1.5)).toBe(1.5);
    expect(canvasBackingRatio(520,0,1)).toBe(1);
    expect(canvasBackingRatio(0,NaN,NaN)).toBe(1);
    expect(canvasBackingRatio(520,4000,1)).toBe(2);
  });
});
