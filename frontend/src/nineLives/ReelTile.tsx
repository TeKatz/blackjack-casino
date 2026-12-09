import {memo} from 'react';
import {NineSymbolArt} from './SymbolArt';
import type {NineLivesSymbol} from './bridge';

/** A single visual template for both the settled grid and the moving reel tape.
 * The caller supplies only layout/result classes, never a different artwork layer. */
export const ReelTile=memo(function ReelTile({symbol,className}:{symbol:NineLivesSymbol;className:string}){
 return <div className={className+' nine-reel-tile'} data-symbol={symbol} data-reel-surface="velvet">
  <div className="nine-symbol-wrap"><NineSymbolArt symbol={symbol}/></div>
 </div>;
});
