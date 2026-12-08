import type {LoungeId} from './bridge';

/** Eight independent, scalable editorial illustrations. No duplicate icon mosaics. */
export function LoungePreview({id}:{id:LoungeId}){
 if(id==='nonograms'||id==='mahjong')return <svg viewBox="0 0 320 116" width="100%" height="100%" aria-hidden="true">
  <rect x="76" y="8" width="168" height="100" rx="8" fill="#17382e" stroke="#d3ba7b"/>
  {id==='nonograms'?Array.from({length:40},(_,i)=><rect key={i} x={112+(i%8)*12} y={28+Math.floor(i/8)*12} width="11" height="11" rx="1" fill={i%8<=Math.floor(i/8)+1?'#87c6a5':'#e5e2c6'}/>):
   Array.from({length:15},(_,i)=><g key={i}><rect x={97+(i%5)*25} y={20+Math.floor(i/5)*26} width="22" height="24" rx="3" fill="#f3e5bf" stroke="#bfa773"/><text x={108+(i%5)*25} y={36+Math.floor(i/5)*26} textAnchor="middle" fill={i%2?'#9e342b':'#27634b'} fontSize="13">{['東','●','萬','發','│'][i%5]}</text></g>)}
 </svg>;
 const className=id==='tower-defense'?'lounge-bastion-preview':
   id==='minesweeper'?'lounge-sweep-preview':'lounge-editorial-preview';
 return <img className={className} src={'/lounge/art/'+id+'.svg'} alt=""
   aria-hidden="true" draggable={false} decoding="async"/>;
}
