const root = '/deepwell/art';
export const art = {
  objects: root + '/objects.png',
  miner: root + '/miner.png',
  scenery: root + '/scenery.png',
  terrain: root + '/terrain.png',
};

export type Frame = readonly [x: number, y: number, width: number, height: number];
export const objectFrames = {
  shop: [4, 69, 374, 324], winch: [379, 23, 362, 370],
  furnace: [748, 13, 319, 380], solar: [1128, 136, 295, 257],
  soil: [25, 463, 308, 242], stone: [391, 458, 294, 244],
  slate: [744, 466, 311, 235], coal: [1121, 456, 299, 246],
  copper: [28, 779, 300, 244], iron: [384, 783, 313, 244],
  copperBar: [743, 793, 318, 229], ironBar: [1105, 794, 318, 228],
} as const satisfies Record<string, Frame>;

type MinerFrame = readonly [Frame, anchorX: number, anchorY: number];
export const minerFrames = {
  walk0: [[62, 5, 244, 343], 160, 343], walk1: [[462, 4, 162, 345], 538, 344],
  walk2: [[778, 10, 264, 337], 901, 342], walk3: [[1199, 6, 148, 341], 1263, 342],
  idle: [[107, 364, 153, 354], 178, 713], jump: [[424, 361, 221, 292], 534, 704],
  fall: [[791, 364, 208, 344], 893, 708], climb0: [[1162, 370, 218, 349], 1238, 714],
  climb1: [[79, 729, 218, 351], 147, 1075], windup: [[384, 730, 256, 348], 520, 1073],
  impact: [[736, 767, 322, 310], 857, 1072], recovery: [[1127, 750, 260, 328], 1237, 1073],
} as const satisfies Record<string, MinerFrame>;

export type ObjectArt = keyof typeof objectFrames;
export type MinerPose = keyof typeof minerFrames;

export function objectStyle(id: ObjectArt) {
  const [x, y, width, height] = objectFrames[id];
  return {
    aspectRatio: `${width} / ${height}`,
    backgroundImage: `url(${art.objects})`,
    backgroundSize: `${1448 / width * 100}% ${1086 / height * 100}%`,
    backgroundPosition: `${100 * x / (1448 - width)}% ${100 * y / (1086 - height)}%`,
  };
}
