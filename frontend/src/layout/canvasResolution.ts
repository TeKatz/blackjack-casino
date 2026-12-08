/** Bounded, quarter-step backing density for a fixed logical canvas.
 *  CSS dimensions and all game-space coordinates remain independent of density.
 */
export function canvasBackingRatio(logicalSize:number,displaySize:number,deviceRatio:number):number{
  const dpr=Number.isFinite(deviceRatio)&&deviceRatio>0?deviceRatio:1;
  const scale=Number.isFinite(displaySize)&&Number.isFinite(logicalSize)&&logicalSize>0
    ?Math.max(1,displaySize/logicalSize):1;
  return Math.min(2,Math.max(1,Math.ceil(dpr*scale*4)/4));
}
