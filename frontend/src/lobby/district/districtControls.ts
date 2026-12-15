export const DEFAULT_KEYS={panUp:'w',panDown:'s',panLeft:'a',panRight:'d',cameraLeft:'1',cameraRight:'2',buildingRotate:'r',roadDown:'q',roadUp:'e'} as const;
export type ControlAction=keyof typeof DEFAULT_KEYS;
export type DistrictKeys=Record<ControlAction,string>;
export const CONTROL_ACTIONS=Object.keys(DEFAULT_KEYS) as ControlAction[];
export const keyName=(key:string)=>key.toUpperCase();
export const validControlKey=(key:unknown):key is string=>typeof key==='string'&&/^[a-z0-9]$/.test(key);
export function readDistrictKeys(raw:unknown):DistrictKeys{
 const keys:DistrictKeys={...DEFAULT_KEYS};
 if(!raw||typeof raw!=='object')return keys;
 const values=raw as Record<string,unknown>,used=new Set<string>();
 for(const action of CONTROL_ACTIONS){const key=values[action];if(!validControlKey(key)||used.has(key))return {...DEFAULT_KEYS};keys[action]=key;used.add(key);}
 return keys;
}
export function rebindDistrictKey(keys:DistrictKeys,action:ControlAction,key:string):DistrictKeys{
 if(!validControlKey(key))return keys;
 const other=CONTROL_ACTIONS.find(a=>a!==action&&keys[a]===key);
 return {...keys,...(other?{[other]:keys[action]}:{}),[action]:key};
}
