// Original SVG artwork retained: Lorc, https://game-icons.net, CC BY 3.0.
import {ABILITY_ATLAS,abilityPosition,cardAbilityId,cardArtBaseId,STATUS_ABILITY_IDS} from './gambitPixelAssets';
import {DUELYST_RELIC_ART,DUELYST_STATUS_ART,duelystIconStyle,type DuelystIconFrame} from './gambitDuelystIcons';
export const CARD_GLYPHS=[
 "broadsword",
 "bordered-shield",
 "shield-bounces",
 "castle",
 "sword-clash",
 "tattered-banner",
 "hammer-drop",
 "mailed-fist",
 "crenulated-shield",
 "shield-reflect",
 "lightning-shout",
 "axe-swing",
 "sword-break",
 "riot-shield",
 "layered-armor",
 "crossed-swords",
 "shining-heart",
 "laurel-crown",
 "gear-hammer",
 "heart-tower",
 "sword-slice",
 "curly-wing",
 "poison-bottle",
 "cloak-dagger",
 "smoking-orb",
 "feathered-wing",
 "daggers",
 "evil-moon",
 "extraction-orb",
 "plain-dagger",
 "flamed-leaf",
 "targeting",
 "angel-wings",
 "poison-gas",
 "shiny-purse",
 "diving-dagger",
 "crescent-blade",
 "lotus-flower",
 "dead-eye",
 "dervish-swords",
 "comet-spark",
 "magic-shield",
 "ice-spear",
 "fireball",
 "open-book",
 "concentration-orb",
 "ice-shield",
 "power-lightning",
 "cursed-star",
 "evil-comet",
 "mirror-mirror",
 "lightning-branches",
 "lightning-electron",
 "magic-portal",
 "heart-inside",
 "hourglass",
 "heavy-lightning",
 "crystal-cluster",
 "bright-explosion",
 "evil-book",
 "erlenmeyer",
 "energy-shield",
 "acid-blob",
 "standing-potion",
 "bottle-vapors",
 "bottled-bolt",
 "broken-bottle",
 "heart-bottle",
 "crystalize",
 "fire-bomb",
 "potion-ball",
 "double-ringed-orb",
 "dripping-blade",
 "pouring-chalice",
 "spiral-bottle",
 "explosion-rays",
 "spiked-armor",
 "goo-skull",
 "floating-crystal",
 "goo-explosion"
] as const;
export const RELIC_GLYPHS=['relic-blade','edged-shield','standing-potion','shiny-purse','lantern','poison-bottle','empty-hourglass','crown','thorny-vine','fluffy-flame'] as const;
export const STATUS_GLYPHS={blade:'broadsword',shield:'edged-shield',heart:'heart-organ',flask:'poison-bottle',spark:'lightning-arc',cards:'book-storm',draw:'open-book',discard:'scroll-unfurled',flame:'mailed-fist',moon:'broken-shield',eye:'targeting',coin:'crown-coin',exhaust:'skull-crossed-bones',crown:'crown'} as const;
export const glyphUrl=(name:string)=>'/gambit/glyphs/'+name+'.svg';
export function Glyph({name,className=''}:{name:string;className?:string}){
 return <span className={'gambit-glyph '+className} style={{maskImage:'url('+glyphUrl(name)+')'}} aria-hidden="true"/>;
}
function AbilityIcon({id,className=''}:{id:number;className?:string}){
 return <span aria-hidden="true" className={'gambit-ability-icon '+className} style={{backgroundImage:'url('+ABILITY_ATLAS+')',backgroundPosition:abilityPosition(id)}}/>;
}
function DuelystIcon({frame,className=''}:{frame:DuelystIconFrame;className?:string}){
 return <span aria-hidden="true" className={'gambit-duelyst-icon '+className} style={duelystIconStyle(frame)}/>;
}
export function StatusGlyph({kind}:{kind:string}){
 const duelyst=DUELYST_STATUS_ART[kind as keyof typeof DUELYST_STATUS_ART];
 if(duelyst)return <DuelystIcon frame={duelyst} className={'gambit-duelyst-status glyph-'+kind}/>;
 const pixel=STATUS_ABILITY_IDS[kind];
 return pixel?<AbilityIcon id={pixel} className={'gambit-status-pixel glyph-'+kind}/>:<Glyph name={STATUS_GLYPHS[kind as keyof typeof STATUS_GLYPHS]??STATUS_GLYPHS.spark} className={'status-glyph glyph-'+kind}/>;
}
export const POTION_SPRITES=['crimson-tonic','iron-draught','spark-elixir','venom-vial','fire-bomb','cleansing-water','focus-draught','smoke-vial'] as const;
export const potionSpritePosition=(id:number)=>`${Math.max(0,Math.min(7,id))*100/7}% 0%`;
export function PotionSprite({id}:{id:number}){
 if(!Number.isInteger(id)||id<0||id>=POTION_SPRITES.length)return null;
 return <span aria-hidden="true" className="gambit-potion-sprite" data-potion={POTION_SPRITES[id]} style={{backgroundPosition:potionSpritePosition(id)}}/>;
}
export function RelicGlyph({effect,id}:{effect:number;id:number}){
 const special=effect>=10,art=special?[0,6,7,3,2,5,1,8,1,0,6,1,5,7,6,6,1,5,2,5,7,6,9][effect-10]:effect;
 return <span className={'gambit-relic-art tier-'+(special?4:id%5)+(special?' unique-relic':'')}><DuelystIcon frame={DUELYST_RELIC_ART[art]??DUELYST_RELIC_ART[0]} className="gambit-duelyst-relic"/><small aria-hidden="true">{special?'✦':['I','II','III','IV','V'][id%5]}</small></span>;
}
export function CardIllustration({id}:{id:number}){
 const base=cardArtBaseId(id);
 return <div className="gambit-card-emblem gambit-card-emblem-pixel" data-gambit-card-art={base}><AbilityIcon id={cardAbilityId(id)} className="gambit-card-pixel-art"/></div>;
}
export function healthPercent(value:number,max:number){return Number.isFinite(value)&&Number.isFinite(max)&&max>0?Math.max(0,Math.min(100,value/max*100)):0;}
export function Health({value,max,enemy=false,projected}:{value:number;max:number;enemy?:boolean;projected?:number}){
 const percent=healthPercent(value,max),next=healthPercent(projected??value,max),delta=projected===undefined?0:projected-value;
 return <div className={'gambit-meter'+(enemy?' foe':'')} role="meter" aria-label="HP" title={value+' / '+max+' HP'+(delta?' → '+projected+' HP':'')} aria-valuenow={Math.max(0,Math.min(max,value))} aria-valuemin={0} aria-valuemax={max}><span aria-hidden="true" className="gambit-health-trail" style={{width:percent+'%'}}/><span className="gambit-health-fill" style={{width:percent+'%'}}/><span aria-hidden="true" className={'gambit-health-projection '+(delta<0?'loss':'gain')} style={{left:Math.min(percent,next)+'%',width:Math.abs(next-percent)+'%',opacity:delta?1:0}}/><span className="gambit-health-label"><StatusGlyph kind="heart"/>{value} / {max} HP</span><span className={'gambit-health-delta '+(delta<0?'loss':'gain')} aria-hidden="true" style={{opacity:delta?1:0}}>{delta>0?'+':''}{delta}</span></div>;
}
export function Energy({value,language,projected}:{value:number;language:'en'|'de';projected?:number}){
 const slots=6,extra=Math.max(0,value-slots),next=projected??value,delta=next-value;
 return <div className="gambit-energy" aria-label={value+' '+(language==='de'?'Energie':'Energy')}><div className="gambit-energy-orb"><StatusGlyph kind="spark"/><b>{value}</b><span className={'gambit-energy-delta '+(delta<0?'loss':'gain')} style={{opacity:delta?1:0}}>{delta>0?'+':''}{delta}</span></div><div className="gambit-energy-detail"><strong>{language==='de'?'ENERGIE':'ENERGY'}</strong><div className="gambit-energy-pips" aria-hidden="true">{Array.from({length:slots},(_,i)=><span key={i} className={(i<value?'charged':'')+(i<value&&i>=next?' forecast-spend':i>=value&&i<next?' forecast-gain':'')}/>)}<small className="gambit-energy-extra" style={{visibility:extra>0?'visible':'hidden'}}>+{extra}</small></div></div></div>;
}

/** Pointer-only shortcut over the sprite. Keyboard and assistive technology use the visible target button. */
export function EnemyTargetZone({enabled,onSelect}:{enabled:boolean;onSelect:()=>void}){
 return <div className="gambit-target-hitbox" aria-hidden="true" data-enabled={enabled} onClick={enabled?onSelect:undefined}/>;
}
