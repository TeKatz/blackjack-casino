const ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'],suits=['♣','♦','♥','♠'];
export function Card({value,empty=false}:{value?:number;empty?:boolean}){
 if(empty)return <span className="poker-card empty" aria-hidden="true">♠</span>;
 const suit=value===undefined?0:Math.floor(value/13),rank=value===undefined?'':ranks[value%13];
 return <span className={'poker-card '+(value===undefined?'back':suit===1||suit===2?'red':'')} aria-label={value===undefined?'Hidden card':rank+' '+suits[suit]}>
 {value===undefined?'♠':<><span className="poker-card-corner">{rank}<small>{suits[suit]}</small></span><span className="poker-card-pip">{suits[suit]}</span><span className="poker-card-corner lower">{rank}<small>{suits[suit]}</small></span></>}</span>;
}
export function Chips(){return <span className="poker-chips" aria-hidden="true"><i/><i/><i/></span>;}
