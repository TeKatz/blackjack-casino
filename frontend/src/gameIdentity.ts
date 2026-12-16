/** Presentation only: never use a display name as a route or save key. */
import raw from './gameIdentity.json';
export type GameLanguage='en'|'de';
export type GameIdentity={id:string;displayName:Record<GameLanguage,string>;category:string;legacyNames:string[];routeAliases:string[]};
export const gameIdentities:readonly GameIdentity[]=raw;
const byId=new Map<string,GameIdentity>();
for(const game of gameIdentities){byId.set(game.id,game);for(const alias of game.routeAliases)byId.set(alias,game);}
export const gameIdentity=(id:string)=>byId.get(id);
export function gameName(id:string,language:GameLanguage='en',fallback=id):string{return gameIdentity(id)?.displayName[language]??fallback;}
export function gameTitle(id:string):Record<GameLanguage,string>{return {en:gameName(id),de:gameName(id,'de')};}
export function gameAliases(id:string):string{return gameIdentity(id)?.legacyNames.join(' ')??'';}
