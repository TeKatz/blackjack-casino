export const ANIMATED_TILE_IDS=[
  'kniffel','chill-lounge','casino-empire','midnight-reels','neon-vault',
  'nine-lives','midnight-manor',
] as const;
export type AnimatedTileId=typeof ANIMATED_TILE_IDS[number];
export function isAnimatedTile(id:string):id is AnimatedTileId{
  return (ANIMATED_TILE_IDS as readonly string[]).includes(id);
}
const palettes:Record<AnimatedTileId,readonly number[]>={
  kniffel:[0xffebc0,0xd5bb7b,0xb2e5f0],
  'chill-lounge':[0xffd698,0xe8b76b,0x91eac8],
  'casino-empire':[0xffdfa4,0xcfa55e,0xa1d7c4],
  'midnight-reels':[0xffbc66,0xf7df96,0xfc737e],
  'neon-vault':[0x74f9ff,0xf66bee,0x8c8bff],
  'nine-lives':[0xe48bff,0xb879fc,0xffda8a],
  'midnight-manor':[0xffdca4,0xc8a5ff,0x98c3f5],
};
export function tileColors(id:AnimatedTileId):readonly number[]{return palettes[id];}
