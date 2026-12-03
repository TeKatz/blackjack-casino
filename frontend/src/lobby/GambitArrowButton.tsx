import './gambit-arrow-button.css';
type Props={direction:'previous'|'next';label:string;onClick:()=>void;disabled?:boolean;size?:'regular'|'compact'};
/** Single icon-only navigation control. No font glyphs, skin slices or inherited layout. */
export function GambitArrowButton({direction,label,onClick,disabled=false,size='regular'}:Props){
 return <button type="button" className={'gambit-arrow-button arrow-'+size} data-direction={direction} aria-label={label} disabled={disabled} onClick={onClick}><svg className="gambit-arrow-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={direction==='previous'?'M15 5 8 12 15 19':'M9 5 16 12 9 19'}/></svg></button>;
}
