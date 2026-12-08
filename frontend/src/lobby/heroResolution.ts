/** Native art dimensions and the shared crop for all four independent plates. */
export const HERO_IMAGE_WIDTH=2172;
export const HERO_IMAGE_HEIGHT=724;
export const HERO_OVERSCAN=48;
export const HERO_PLANES=[
 {id:'back',file:'hero-room.png',x:-.12,y:-.10},
 {id:'mid',file:'hero-seating.png',x:.20,y:.16},
 {id:'table',file:'hero-table.png',x:.36,y:.27},
 {id:'front',file:'hero-front.png',x:.56,y:.38},
] as const;

/** A single centered cover rectangle, with extra space on all four sides. */
export function heroCoverWidth(width:number,height:number):number{
 return Math.ceil(Math.max(Math.max(0,width)+HERO_OVERSCAN,
   (Math.max(0,height)+HERO_OVERSCAN)*HERO_IMAGE_WIDTH/HERO_IMAGE_HEIGHT));
}
export function heroPointerTarget(x:number,y:number,width:number,height:number){
 const normalize=(v:number,extent:number)=>Math.max(0,Math.min(1,v/Math.max(1,extent)))-.5;
 return {x:normalize(x,width)*16,y:normalize(y,height)*12};
}
