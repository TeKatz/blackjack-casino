import './localGames.css';

const catalog=[
 ['♠','Blackjack','blackjack','Two seats · One dealer','Zwei Plätze · Ein Dealer','blackjack-team','Shared hand','Gemeinsame Hand'],
 ['◎','Roulette','roulette','Team target','Teamziel','roulette-vs','Duel','Duell'],
 ['♦','Texas Hold’em','texas-holdem','Tag team','Team'],
 ['⚄','Fivefold Dice','dice','Shared sheet','Gemeinsamer Bogen','dice-vs','Duel','Duell','dice-team','Team vs AI','Team gegen KI'],
 ['✤','Memory','memory','Relay','Staffel','memory-vs','Duel','Duell'],
 ['♞','Midnight Chess','chess','Team vs AI','Team gegen KI','chess-vs','Duel','Duell'],
 ['▦','Sudoku','sudoku','Shared board','Gemeinsames Feld'],
 ['⚑','Midnight Sweep','minesweeper','Shared field','Gemeinsames Feld'],
 ['Aa','Word Search','words','Relay','Staffel','words-vs','Duel','Duell'],
 ['◉','Pinball Works','pinball','Shared flippers','Gemeinsame Flipper']
];
type Props={category?:string;de:boolean};
export function LocalGames(props:Props){
 const {de}=props;
 function launch(mode:string){
  window.chrome?.webview?.postMessage({type:'coop.open',version:1,mode});
 }
 return <>
  <p>{de?'Originalspiele zu zweit · Spielstände und Belohnungen gelten bis zur Rückkehr ins Casino.':'Play together in the original games. Saves and rewards last until you return to the casino.'}</p>
  <div className="pair-catalog">{catalog.filter(row=>!props.category||row[2]===props.category||
   (props.category==='chill-lounge'&&['memory','chess','pinball','sudoku','minesweeper','words'].includes(row[2]))).map(([icon,name,...modes])=><article key={name}>
   <i aria-hidden="true">{icon}</i><h3>{de&&name==='Word Search'?'Wortsuche':name}</h3>
   <div>{modes.map((id,i)=>i%3===0?<button key={id} onClick={()=>launch(id)}>{modes[i+(de?2:1)]}</button>:null)}</div>
  </article>)}</div>
 </>;
}
