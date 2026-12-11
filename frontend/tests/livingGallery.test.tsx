import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {LoungePreview} from '../src/lounge/LoungePreview';
import {galleryFormat,galleryPage,GALLERY_CAPACITY} from '../src/lounge/livingGallery';
import {isLoungeId,loungeIds} from '../src/lounge/bridge';

describe('Living Gallery',()=>{
 const games=loungeIds.map(id=>({id}));
 it('fits twelve activities in a complete six by three mosaic',()=>{
  const sizes=games.map((_,i)=>galleryFormat(i,games.length));
  expect(GALLERY_CAPACITY).toBe(12);
  expect(sizes.filter(s=>s==='featured')).toHaveLength(1);
  expect(sizes.filter(s=>s==='standard')).toHaveLength(3);
  expect(sizes.filter(s=>s==='compact')).toHaveLength(8);
  expect(sizes.reduce((sum,s)=>sum+(s==='featured'?4:s==='standard'?2:1),0)).toBe(18);
 });
 it('keeps stable order, promotes the chosen game and paginates without duplicates',()=>{
  const extended=[...games,{id:'future'}];
  expect(galleryPage(extended,'mahjong',0)[0].id).toBe('mahjong');
  const first=galleryPage(extended,'mahjong',0),last=galleryPage(extended,'mahjong',1);
  expect(new Set([...first,...last].map(g=>g.id)).size).toBe(13);
  expect(last).toHaveLength(1);
  expect(galleryFormat(0,3)).toBe('standard');
  expect(Array.from({length:11},(_,i)=>galleryFormat(i,11)).filter(s=>s==='standard')).toHaveLength(4);
 });
 it('appends the developer prototype without moving a regular game off the first page',()=>{
  const extended=[...games,{id:'singularity'}];
  for(const featured of loungeIds){
   expect(new Set(galleryPage(extended,featured,0).map(g=>g.id))).toEqual(new Set(loungeIds));
   expect(galleryPage(extended,featured,1).map(g=>g.id)).toEqual(['singularity']);
  }
  expect(renderToStaticMarkup(<LoungePreview id="singularity" format="standard"/>)).toContain('data-art="singularity"');
 });
 it('renders all three formats for every game including the native chess route',()=>{
  expect(isLoungeId('chess')).toBe(true);
  for(const id of loungeIds)for(const format of ['featured','standard','compact'] as const){
   const svg=renderToStaticMarkup(<LoungePreview id={id} format={format}/>);
   expect(svg).toContain('data-art="'+id+'"');
   expect(svg).toContain('<svg');
   expect(svg).not.toContain('<img');
  }
 });
});
