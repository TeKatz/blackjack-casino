import {memo} from 'react';

/** Fixed engraving on the cabinet header, never mounted in a reel tile. */
export const CabinetOrnaments=memo(function CabinetOrnaments(){
 return <div className="nine-cabinet-ornaments" aria-hidden="true">
  {[0,1].map(side=><svg key={side} viewBox="0 0 144 68" fill="none" focusable="false">
   <path d="M3 34H45M99 34H141M9 29H37M9 39H37M107 29H135M107 39H135" stroke="currentColor" strokeWidth=".8"/>
   <path d="M72 4L102 34 72 64 42 34Z M72 10L96 34 72 58 48 34Z" stroke="currentColor" strokeWidth=".8"/>
   <circle cx="72" cy="34" r="18" stroke="currentColor" strokeDasharray="1 4"/>
   <path d="M76 20A15 15 0 1 0 76 48A13 13 0 0 1 76 20Z" fill="currentColor"/>
   <path d="M84 23L86 29 92 31 86 33 84 39 82 33 76 31 82 29Z" fill="currentColor" opacity=".8"/>
   <circle cx="3" cy="34" r="2" fill="currentColor"/><circle cx="141" cy="34" r="2" fill="currentColor"/>
  </svg>)}
 </div>;
});
