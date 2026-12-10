/** Presentation only: a chess preview never becomes a native LoungeId. */
export const GALLERY_CAPACITY=11;
export type GalleryFormat='featured'|'standard'|'compact';
export function galleryPage<T extends {id:string}>(games:readonly T[],featured:string,page:number):T[]{
 const preferred=games.find(game=>game.id===featured);
 const ordered=preferred?[preferred,...games.filter(game=>game.id!==featured)]:[...games];
 const last=Math.max(0,Math.ceil(ordered.length/GALLERY_CAPACITY)-1);
 const start=Math.min(last,Math.max(0,Math.trunc(page)))*GALLERY_CAPACITY;
 return ordered.slice(start,start+GALLERY_CAPACITY);
}
export function galleryFormat(index:number,count:number):GalleryFormat{
 return count===GALLERY_CAPACITY?(index===0?'featured':index<5?'standard':'compact'):'standard';
}
