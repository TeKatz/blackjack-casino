import type {Life} from './life';
import type {Power} from './forces';

export type Start={sea?:number;name:string;seed:number;creative:boolean};
export const landscapes=[
 ['Kontinente','Continents',0],['Archipel','Archipelago',.023],['Hochland','Highlands',-.023],
] as const;
export const projects=[
 ['hydro',6,0,'','Wasserkreislauf','Water cycle','Regen und Blüte kosten halb so viel.','Halve rain and bloom costs.'],
 ['flora',10,1,'hydro','Wurzelnetz','Root network','Pflanzen wachsen 60 % schneller.','Plants grow 60% faster.'],
 ['reserve',16,2,'flora','Lebendige Welt','Living world','Doppelte Essenz aus der Biosphäre.','Double essence from the biosphere.'],
 ['wind',6,0,'','Atmosphäre','Atmosphere','Schaltet Wärme und Eiszeit frei.','Unlock warmth and ice ages.'],
 ['tides',10,1,'wind','Gezeiten','Tides','Schaltet Flut und Dürre frei.','Unlock floods and droughts.'],
 ['core',15,2,'tides','Erdkern','Inner core','Schaltet Vulkane und Erdbeben frei.','Unlock volcanoes and earthquakes.'],
 ['orbit',24,4,'core','Himmelsmechanik','Orbital mechanics','Schaltet Meteoriten frei.','Unlock meteor impacts.'],
 ['lens',8,0,'','Weitwinkel','Wide field','Maximaler Pinselradius 500 statt 350.','Increase maximum brush radius from 350 to 500.'],
 ['time',12,1,'lens','Zeitlupe & Zeitraffer','Time control','Neue Geschwindigkeiten 0,5× und 24×.','Additional speeds of 0.5× and 24×.'],
 ['vault',18,2,'time','Sternenspeicher','Stellar reservoir','Essenzlimit 300 statt 120.','Raise essence capacity from 120 to 300.'],
] as const;
export type Project=typeof projects[number][0];
export const costs:Record<Power,[number,Project?]>={
 rain:[6],bloom:[10],warm:[12,'wind'],frost:[14,'wind'],flood:[20,'tides'],drought:[16,'tides'],
 quake:[30,'core'],volcano:[36,'core'],impact:[55,'orbit']
};
export const goals=[
 ['biomes',3,'Drei Biome untersuchen','Survey three biomes'],
 ['edits',5,'Fünf Landschaftseingriffe','Shape terrain five times'],
 ['births',10,'Erste Generation','First generation'],
 ['casts',2,'Zwei Kräfte einsetzen','Use two different powers'],
 ['hunts',10,'Nahrungskette','Food chain'],
 ['trees',2500,'Waldgürtel','Forest belt'],
 ['animals',150,'Wilde Weiten','Wild frontiers'],
 ['biomes',7,'Feldforschung','Fieldwork'],
 ['projects',3,'Institut','Institute'],
 ['lines',6,'Neue Zweige','New branches'],
 ['births',500,'Kinderstube','Nursery'],
 ['hunts',150,'Spitzenräuber','Apex predators'],
 ['age',600,'Zehn Minuten Weltzeit','Ten simulated minutes'],
 ['trees',4000,'Urwald','Old growth'],
 ['generations',12,'Erbe','Inheritance'],
 ['projects',7,'Akademie','Academy'],
 ['casts',9,'Naturgewalten','Forces of nature'],
 ['biomes',9,'Weltatlas','World atlas'],
 ['lines',24,'Artenreichtum','Biodiversity'],
 ['births',3000,'Lebenswerk','Life’s work'],
 ['age',3600,'Eine Stunde Weltzeit','One simulated hour'],
 ['projects',10,'Alle Technologien','All technologies'],
 ['generations',50,'Dynastie','Dynasty'],
 ['lines',60,'Archiv der Evolution','Archive of evolution']
] as const;

export function initial(start:Start){
 return {v:1,name:start.name.slice(0,24),creative:start.creative,essence:80,knowledge:6,dust:0,
  tech:[] as Project[],seen:[] as number[],used:[] as Power[],done:[] as number[],
  best:{edits:0,trees:0,animals:0,births:0,hunts:0,generations:0,lines:0,age:0,projects:0,casts:0,biomes:0}};
}
export type Progress=ReturnType<typeof initial>;
export function restoreProgress(start:Start,value:unknown):Progress{
 const blank=initial(start);
 if(!value||typeof value!=='object')return blank;
 const p=value as Progress;
 const finite=(v:number)=>Number.isFinite(v)&&v>=0&&v<1e10;
 if(p.v!==1||typeof p.name!=='string'||p.name.length>24||typeof p.creative!=='boolean'||
  !p.best||!Object.keys(blank.best).every(k=>finite(p.best[k as keyof Progress['best']]))||
  ![p.essence,p.knowledge,p.dust].every(finite)||!Array.isArray(p.tech)||!p.tech.every(id=>projects.some(x=>x[0]===id))||
  !Array.isArray(p.seen)||!p.seen.every(id=>Number.isInteger(id)&&id>=0&&id<9)||
  !Array.isArray(p.used)||!p.used.every(id=>Object.hasOwn(costs,id))||
  !Array.isArray(p.done)||!p.done.every(id=>Number.isInteger(id)&&!!goals[id]))return blank;
 return p;
}
export const unlocked=(p:Progress,id:Project)=>p.creative||p.tech.includes(id);
export function price(p:Progress,kind:Power){
 const [cost,need]=costs[kind];
 if(p.creative)return 0;
 if(need&&!unlocked(p,need))return Infinity;
 return !need&&unlocked(p,'hydro')?cost/2:cost;
}
export function research(p:Progress,id:Project){
 const row=projects.find(r=>r[0]===id);
 if(!row||unlocked(p,id)||p.knowledge<row[1]||p.dust<row[2]||(row[3]&&!p.tech.includes(row[3])))return false;
 p.knowledge-=row[1];p.dust-=row[2];p.tech.push(id);return true;
}
export function progress(p:Progress,life:Life,age:number){
 const s=life.stats(),b=p.best;
 const seconds=Math.max(0,age-b.age);
 p.essence=Math.min(unlocked(p,'vault')?300:120,p.essence+seconds*(.18+s.cover/65+s.count/900)*(unlocked(p,'reserve')?2:1));
 p.knowledge+=Math.max(0,Math.floor(age/45)-Math.floor(b.age/45))+Math.max(0,s.nodes.length-Math.max(2,b.lines))*2;
 b.age=Math.max(b.age,age);b.trees=Math.max(b.trees,s.trees);b.animals=Math.max(b.animals,s.count);
 b.generations=Math.max(b.generations,...s.nodes.map(a=>a.generation));
 b.births=s.births;b.hunts=s.hunts;b.lines=s.nodes.length;b.biomes=p.seen.length;
 b.casts=p.used.length;b.projects=p.tech.length;
 goals.forEach(([key,amount],i)=>{
  if(b[key]<amount||p.done.includes(i))return;
  p.done.push(i);p.dust++;p.knowledge+=4;
 });
}
