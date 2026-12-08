/** Original OpenDuelyst CC0 atlases, first non-rotated frame from pinned upstream plist. */
export const DUELYST_ICON_ROOT='/gambit/duelyst-icons/';
export const DUELYST_RELIC_ART=[
  {
    "name": "artifact_f4_spectralblade",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  },
  {
    "name": "artifact_f1_bigshield",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  },
  {
    "name": "artifact_f5_eternalheart",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  },
  {
    "name": "artifact_f1_goldenvitriol",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  },
  {
    "name": "artifact_f2_spellfan",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  },
  {
    "name": "artifact_f2_bloodleechmask",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  },
  {
    "name": "artifact_f2_unboundedenergyamulet",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  },
  {
    "name": "artifact_f5_godhammer",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  },
  {
    "name": "artifact_f3_spinecleaver",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  },
  {
    "name": "artifact_f3_wildfireankh",
    "x": 98,
    "y": 196,
    "w": 48,
    "h": 48,
    "W": 512,
    "H": 256
  }
] as const;
export const DUELYST_STATUS_ART={
  "draw": {
    "name": "icon_f1_trinityoath",
    "x": 49,
    "y": 49,
    "w": 48,
    "h": 48,
    "W": 256,
    "H": 256
  },
  "discard": {
    "name": "icon_f3_godmulligan",
    "x": 49,
    "y": 98,
    "w": 48,
    "h": 48,
    "W": 256,
    "H": 256
  },
  "cards": {
    "name": "icon_f2_heavens_eclipse",
    "x": 49,
    "y": 147,
    "w": 48,
    "h": 48,
    "W": 256,
    "H": 256
  }
} as const;
export type DuelystIconFrame={name:string;x:number;y:number;w:number;h:number;W:number;H:number};
export function duelystIconStyle(f:DuelystIconFrame){
 return {backgroundImage:'url('+DUELYST_ICON_ROOT+f.name+'.png)',backgroundSize:(f.W/f.w*100)+'% '+(f.H/f.h*100)+'%',backgroundPosition:(f.W===f.w?0:f.x/(f.W-f.w)*100)+'% '+(f.H===f.h?0:f.y/(f.H-f.h)*100)+'%'};
}
