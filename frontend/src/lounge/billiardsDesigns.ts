export const TableFinish:Record<string,{frame:number;metal:number;inset:number;radius:number;caption:string}> = {
 emerald:{frame:0x543a24,metal:0xc2a06b,inset:0x2b221b,radius:32,caption:'LACQUERED OAK'},
 royal:{frame:0x172b3c,metal:0xb4c5d3,inset:0x243b4c,radius:16,caption:'BRUSHED CHROME'},
 wine:{frame:0x48212a,metal:0xd7ae74,inset:0x301b24,radius:36,caption:'ART DECO BRASS'},
 slate:{frame:0x242b37,metal:0x92aec9,inset:0x111921,radius:8,caption:'CARBON & STEEL'},
 'slate-animated':{frame:0x202838,metal:0x9bc7e8,inset:0x0b1423,radius:8,caption:'ASCENDANT / KINETIC FRAME'},
};
type Part={from:number;to:number;width:number;color:number};
const band=(from:number,to:number,width:number,color:number):Part=>({from,to,width,color});
// Distances measured from the tip. Same construction in the showroom and game.
export function cueParts(id:string):Part[]{
 const tip=band(0,.026,3.8,0x88a9bb),ferrule=band(.026,.07,4.4,0xf2e5c7);
 const shaft=id==='astral'?0x567b91:id==='midnight'?0x566579:id==='ivory'?0xe9dfbc:id==='walnut'?0xb48150:0xd3b17a;
 const parts=[tip,ferrule,band(.07,.55,4.8,shaft)];
 if(id==='walnut')return [...parts,band(.55,.59,6,0xcda77b),band(.59,.83,7,0x512e23),...Array.from({length:9},(_,i)=>band(.60+i*.025,.608+i*.025,7.2,0x946749)),band(.83,.96,8,0x6d4029),band(.96,1,8.5,0xd1ad77)];
 if(id==='ivory')return [...parts,band(.55,.58,6,0xc9a557),band(.58,.68,7,0xf2e7ce),band(.68,.85,7.8,0x4a3825),...Array.from({length:5},(_,i)=>band(.69+i*.032,.699+i*.032,8,0xe6c47b)),band(.85,.96,8.5,0xf2e7ce),band(.96,1,8.5,0xc9a557)];
 if(id==='astral')return [...parts,band(.55,.575,6,0xc6f3f6),band(.575,.94,7.8,0x22213d),...Array.from({length:10},(_,i)=>band(.59+i*.033,.601+i*.033,8,i%2?0xa98be2:0x66cbd7)),band(.94,.965,8.5,0xd5a5ff),band(.965,1,9,0x192138)];
 if(id==='midnight')return [...parts,band(.55,.575,6,0x9cbaf1),band(.575,.94,7.5,0x1a2030),...Array.from({length:13},(_,i)=>band(.585+i*.026,.592+i*.026,7.8,0x3e4b62)),band(.94,.965,8.4,0x9cbaf1),band(.965,1,8.8,0x10141d)];
 return [...parts,band(.55,.59,6.2,0xcbb083),band(.59,.91,7,0x3e291c),band(.91,.97,8,0x845d39),band(.97,1,8,0xe4c49b)];
}
