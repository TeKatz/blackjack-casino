export const ANIMATED_TILE_IDS=[
  'kniffel','chill-lounge','casino-empire','midnight-reels','neon-vault',
  'nine-lives','midnight-manor',
] as const;
export type AnimatedTileId=typeof ANIMATED_TILE_IDS[number];
export function isAnimatedTile(id:string):id is AnimatedTileId{
  return (ANIMATED_TILE_IDS as readonly string[]).includes(id);
}
