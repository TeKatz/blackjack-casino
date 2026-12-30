import type {Frame} from './art';

const folder = '/deepwell/art/';
export const expeditionArt = {
  birds: folder + 'bird-flight.png',
  rock: folder + 'deep-terrain-textures.png',
  climb: folder + 'miner-climb.png',
  drill: folder + 'miner-drill.png',
  plants: folder + 'vegetation-atmosphere.png',
  station: folder + 'deep-stations.png',
};

export const stationFrames = {
  ruin: [1, 46, 364, 327], depot: [381, 46, 359, 327], pylon: [779, 10, 272, 363],
  generator: [1090, 36, 357, 336], wornGear: [31, 417, 290, 275], gear: [391, 416, 293, 278],
  wire: [736, 434, 317, 252], deadCell: [1110, 428, 309, 263], cell: [31, 753, 315, 287],
  heart: [373, 735, 323, 314], relic: [740, 735, 325, 312], lens: [1121, 749, 290, 279],
} as const satisfies Record<string, Frame>;

export const vegetationFrames = [
  [51, 17, 263, 312], [405, 59, 306, 270], [748, 121, 328, 209], [1136, 65, 282, 264],
  [60, 384, 238, 293], [404, 399, 278, 276], [765, 392, 279, 279], [1102, 383, 325, 285],
  [33, 725, 299, 326], [389, 779, 310, 219], [740, 814, 325, 179], [1091, 752, 336, 263],
] as const satisfies readonly Frame[];

export const birdFrames = [
  [101, 43, 271, 300], [510, 112, 284, 231], [901, 189, 402, 153], [1377, 189, 315, 216],
  [81, 594, 291, 238], [516, 595, 327, 175], [941, 544, 335, 200], [1355, 592, 403, 149],
] as const satisfies readonly Frame[];

type Anchored = readonly [frame: Frame, x: number, y: number];
export const climbFrames = [
  [[161, 14, 238, 484], 375, 65], [[627, 22, 234, 477], 841, 83],
  [[1125, 24, 227, 475], 1331, 86], [[162, 528, 223, 484], 364, 556],
  [[629, 534, 229, 478], 835, 578], [[1131, 526, 227, 486], 1336, 563],
] as const satisfies readonly Anchored[];

type DrillFrame = {frame: Frame; foot: readonly [number, number]; emitter: readonly [number, number]; gauge: readonly [number, number]; angle: number};
export const drillFrames: readonly DrillFrame[] = [
  {frame:[29,45,290,407],foot:[116,445],emitter:[306,265],gauge:[206,267],angle:0},
  {frame:[327,73,340,378],foot:[467,443],emitter:[654,281],gauge:[558,278],angle:0},
  {frame:[749,54,253,391],foot:[835,438],emitter:[936,365],gauge:[940,264],angle:Math.PI / 2},
  {frame:[1117,83,273,366],foot:[1219,442],emitter:[1360,114],gauge:[1292,183],angle:-1.03},
];
export const batteryFrames = [
  [10, 517, 331, 198], [372, 517, 331, 199], [734, 517, 331, 199], [1096, 517, 331, 199],
] as const satisfies readonly Frame[];
export const drillEffects = [
  [69, 886, 180, 76], [316, 875, 396, 101], [773, 829, 230, 192], [1158, 820, 203, 205],
] as const satisfies readonly Frame[];

export const deepRock = ['b', 'g', 'o', 'n', 'j', 'v', 'z', '!'] as const;

export function atlasStyle(url: string, imageWidth: number, imageHeight: number, [x,y,w,h]: Frame) {
  return {
    aspectRatio: `${w} / ${h}`,
    backgroundImage: `url(${url})`,
    backgroundSize: `${imageWidth / w * 100}% ${imageHeight / h * 100}%`,
    backgroundPosition: `${100 * x / (imageWidth - w)}% ${100 * y / (imageHeight - h)}%`,
  };
}
