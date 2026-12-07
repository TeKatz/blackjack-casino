import portraits from './assets/evidence/hollander-portraits.avif';
import exhibits from './assets/evidence/hollander-exhibits.avif';
import type {Language} from './hotlineContent';
export const portraitTiles:Readonly<Record<string,number>>={'P-1053':0,'P-1028':1,'P-1074':2,'P-1036':3,'P-1039':4,'P-1061':5,'P-1019':6,'investigator-cross':7};
export const photoTiles:Readonly<Record<string,number>>={'H05-51':0,'H05-52':1,'H05-53':2,'H05-54':3};
export function RecordPortrait({id,language}:{id:string;language:Language}){
 const tile=portraitTiles[id];
 return <div className="mh-record-portrait" role="img" aria-label={tile===undefined?(language==='de'?'Kein Foto archiviert':'No archived photograph'):(language==='de'?'Archiviertes Personenfoto':'Archived personnel photograph')}>{tile===undefined?<div className="mh-portrait-missing"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="27" r="15" fill="#87949b"/><path d="M12 73c0-25 56-25 56 0" fill="#87949b"/></svg><small>{language==='de'?'KEIN FOTO':'NO PHOTO'}</small></div>:<div className="mh-portrait-tile" style={{backgroundImage:'url('+portraits+')',backgroundPosition:(tile%4)*100/3+'% '+Math.floor(tile/4)*100+'%'}}/>}</div>;
}
export function ExhibitPhoto({id,label}:{id:string;label:string}){const tile=photoTiles[id];if(tile===undefined)return null;return <svg viewBox="0 0 256 256" role="img" aria-label={label} preserveAspectRatio="xMidYMid meet"><image href={exhibits} x={-tile*256} y="0" width="1024" height="256"/></svg>;}
