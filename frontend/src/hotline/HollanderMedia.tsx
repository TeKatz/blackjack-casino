import portrait0 from './assets/evidence/aster-personnel-1.avif';
import portrait1 from './assets/evidence/aster-personnel-2.avif';
import portrait2 from './assets/evidence/aster-personnel-3.avif';
import portrait3 from './assets/evidence/aster-personnel-4.avif';
import portrait4 from './assets/evidence/aster-personnel-5.avif';
import {portraitTiles,PORTRAIT_COLUMNS,PORTRAIT_ROWS} from './personnelPortraits';
export {portraitTiles} from './personnelPortraits';
const portraits=[portrait0,portrait1,portrait2,portrait3,portrait4];
import exhibits from './assets/evidence/hollander-exhibits.avif';
import type {Language} from './hotlineContent';

export const photoTiles:Readonly<Record<string,number>>={'H05-51':0,'H05-52':1,'H05-53':2,'H05-54':3};
export function RecordPortrait({id,language}:{id:string;language:Language}){
 const tile=portraitTiles[id];
 return <div className="mh-record-portrait" role="img" aria-label={tile===undefined?(language==='de'?'Kein Foto archiviert':'No archived photograph'):(language==='de'?'Archiviertes Personenfoto':'Archived personnel photograph')}>{tile===undefined?<div className="mh-portrait-missing"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="27" r="15" fill="#87949b"/><path d="M12 73c0-25 56-25 56 0" fill="#87949b"/></svg><small>{language==='de'?'KEIN FOTO':'NO PHOTO'}</small></div>:<div className="mh-portrait-tile" style={{backgroundImage:'url('+portraits[tile.sheet]+')',backgroundSize:PORTRAIT_COLUMNS*100+'% '+PORTRAIT_ROWS*100+'%',backgroundPosition:(tile.tile%PORTRAIT_COLUMNS)*100/(PORTRAIT_COLUMNS-1)+'% '+Math.floor(tile.tile/PORTRAIT_COLUMNS)*100/(PORTRAIT_ROWS-1)+'%'}}/>}</div>;
}
export function ExhibitPhoto({id,label}:{id:string;label:string}){const tile=photoTiles[id];if(tile===undefined)return null;return <svg viewBox="0 0 256 256" role="img" aria-label={label} preserveAspectRatio="xMidYMid meet"><image href={exhibits} x={-tile*256} y="0" width="1024" height="256"/></svg>;}
