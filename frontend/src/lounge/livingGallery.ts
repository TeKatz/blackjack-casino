/** Full desktop mosaics occupy exactly eighteen grid cells. */
export const GALLERY_CAPACITY=12;
export type GalleryFormat='featured'|'standard'|'compact';
export function galleryPage<T extends {id:string}>(games:readonly T[],featured:string,page:number):T[]{
 const preferred=games.find(game=>game.id===featured);
 const ordered=preferred?[preferred,...games.filter(game=>game.id!==featured)]:[...games];
 const last=Math.max(0,Math.ceil(ordered.length/GALLERY_CAPACITY)-1);
 const start=Math.min(last,Math.max(0,Math.trunc(page)))*GALLERY_CAPACITY;
 return ordered.slice(start,start+GALLERY_CAPACITY);
}
export function galleryFormat(index:number,count:number):GalleryFormat{
 return count===11||count===12?(index===0?'featured':index<(count===12?4:5)?'standard':'compact'):'standard';
}
