// Original procedural low-poly meshes for Midnight District. No external artwork.
// Geometry is shared by the world renderer and the catalog renderer.
import {materialPalette,parseObj} from './districtModel';

type Vec=[number,number,number];
const colors:Record<string,Vec>={concrete:[.52,.55,.57],joint:[.32,.36,.38],lightConcrete:[.68,.71,.70],wood:[.69,.49,.30],woodEdge:[.43,.30,.21],steel:[.37,.46,.51],dark:[.20,.26,.30],white:[.86,.89,.87],teal:[.24,.57,.60],blue:[.32,.53,.66],glass:[.36,.63,.72],green:[.35,.58,.35],yellow:[.95,.72,.24],red:[.70,.31,.23],roof:[.29,.35,.40]};
const mtl=Object.entries(colors).map(([k,v])=>'newmtl '+k+'\nKd '+v.join(' ')).join('\n');
class MeshBuilder{
 private vertices=0;
 private lines:string[]=[];
 face(points:Vec[],material:string){
  const first=this.vertices+1;
  for(const p of points)this.lines.push('v '+p.join(' '));
  this.vertices+=points.length;
  this.lines.push('usemtl '+material,'f '+points.map((_,i)=>first+i).join(' '));
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,material:string){
  const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,t=y+h;
  const p:Vec[]=[[a,y,c],[b,y,c],[b,y,e],[a,y,e],[a,t,c],[b,t,c],[b,t,e],[a,t,e]];
  for(const f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])this.face(f.map(i=>p[i]),material);
 }
 cylinder(x:number,y:number,z:number,r:number,h:number,material:string,top=r,segments=10){
  const bottom:Vec[]=[],upper:Vec[]=[];
  for(let i=0;i<segments;i++){const a=i*2*Math.PI/segments;bottom.push([x+r*Math.cos(a),y,z+r*Math.sin(a)]);upper.push([x+top*Math.cos(a),y+h,z+top*Math.sin(a)]);}
  this.face(bottom,material);this.face([...upper].reverse(),material);
  for(let i=0;i<segments;i++){const j=(i+1)%segments;this.face([bottom[i],upper[i],upper[j],bottom[j]],material);}
 }
 result(){const palette=materialPalette(mtl);return {mesh:parseObj(this.lines.join('\n'),1,palette.uv),palette};}
}
function rails(b:MeshBuilder,wood:boolean,length:number,width:number,level=.09){
 const m=wood?'woodEdge':'steel';
 for(const x of [-width/2,width/2]){
  for(const z of [-length*.40,0,length*.40])b.box(x,level,z,.035,.15,.035,m);
  b.box(x,level+.13,0,.035,.035,length,m);
 }
}
function leisure(){
 const b=new MeshBuilder();
 b.box(0,0,0,.96,.08,.92,'woodEdge');b.box(0,.08,0,.96,.035,.92,'wood');
 for(let i=0;i<8;i++)b.box(0,.115,-.40+i*.112,.94,.006,.014,'woodEdge');
 for(const x of [-.32,.32]){b.box(x,.12,-.16,.19,.075,.09,'woodEdge');b.box(x,.195,-.20,.19,.07,.025,'wood');}
 for(const x of [-.29,.29])for(const z of [-.34,.04])b.box(x,.12,z,.035,.23,.035,'white');
 b.box(0,.35,-.15,.70,.04,.47,'teal');b.box(0,.39,-.15,.59,.035,.37,'white');
 for(const x of [-.39,.39]){b.box(x,.12,.29,.12,.10,.12,'concrete');b.cylinder(x,.22,.29,.075,.09,'green',.045,6);}
 return b.result();
}
function passenger(){
 const b=new MeshBuilder();
 b.box(0,0,0,.98,.08,.92,'concrete');b.box(0,.08,0,.94,.025,.89,'lightConcrete');
 b.box(0,.105,-.18,.74,.28,.40,'white');
 for(const x of [-.24,0,.24])b.box(x,.17,.025,.17,.14,.012,'glass');
 b.box(0,.39,-.10,.88,.055,.59,'blue');b.box(0,.445,-.10,.88,.025,.05,'white');
 for(const x of [-.36,.36])b.box(x,.105,.28,.045,.30,.045,'steel');
 b.box(0,.105,.38,.76,.012,.035,'yellow');b.box(.34,.11,.21,.08,.15,.08,'dark');
 return b.result();
}
function gangway(wood:boolean){
 const b=new MeshBuilder(),w=wood?.62:.54;
 b.box(0,0,0,w,.055,1,wood?'woodEdge':'steel');b.box(0,.055,0,w,.025,1,wood?'wood':'lightConcrete');
 for(let i=0;i<7;i++)b.box(0,.080,-.43+i*.143,w-.035,.007,.018,wood?'woodEdge':'steel');
 rails(b,wood,.96,w-.035,.08);
 return b.result();
}
function head(wood:boolean){
 const b=new MeshBuilder();
 b.box(0,0,0,.96,.09,.55,wood?'woodEdge':'steel');
 b.box(0,.09,0,.96,.03,.55,wood?'wood':'concrete');
 for(const x of [-.39,.39]){b.box(x,.12,-.17,.06,.10,.06,wood?'woodEdge':'yellow');b.box(x,.12,.17,.06,.10,.06,wood?'woodEdge':'yellow');}
 if(wood){b.box(-.25,.12,-.08,.21,.07,.10,'woodEdge');b.box(.25,.12,-.08,.21,.07,.10,'woodEdge');}
 else{b.box(0,.12,.22,.88,.012,.035,'yellow');for(const x of [-.32,.32])b.cylinder(x,.12,0,.035,.08,'dark',.035,8);}
 return b.result();
}
function slab(){
 const b=new MeshBuilder();
 b.box(0,0,0,1,.035,1,'joint');b.box(0,.035,0,.985,.025,.985,'concrete');
 return b.result();
}
function power(){
 const b=new MeshBuilder();
 // Low turbine hall, switchyard, cooling towers and stacks, each with a
 // different silhouette. Everything fits within one normalized campus.
 b.box(0,0,0,1,.026,1,'concrete');
 b.box(-.16,.026,-.10,.55,.22,.47,'lightConcrete');
 b.box(-.16,.246,-.10,.59,.035,.50,'roof');
 for(const x of [-.35,-.20,-.05,.10]){b.box(x,.10,.138,.09,.10,.012,'glass');b.box(x,.281,-.11,.07,.042,.28,'steel');}
 b.box(-.16,.03,.22,.51,.10,.13,'dark');b.box(-.16,.13,.22,.54,.025,.15,'steel');
 for(const x of [.28,.43]){
  b.cylinder(x,.026,-.27,.078,.115,'lightConcrete',.054);
  b.cylinder(x,.141,-.27,.054,.12,'concrete',.075);
  b.cylinder(x,.261,-.27,.078,.022,'steel',.078);
  b.cylinder(x,.284,-.27,.058,.006,'dark');
 }
 for(const x of [-.40,-.24]){
  b.cylinder(x,.026,-.40,.035,.38,'lightConcrete',.027);
  b.cylinder(x,.31,-.40,.032,.06,'red',.029);
  b.cylinder(x,.39,-.40,.032,.015,'dark',.032);
 }
 for(const x of [.25,.42])for(const z of [.02,.24]){
  b.box(x,.026,z,.13,.095,.15,'steel');
  for(const dx of [-.04,.04])b.cylinder(x+dx,.121,z,.017,.07,'white',.012,8);
  b.box(x,.026,z+.09,.15,.018,.02,'yellow');
 }
 b.box(.32,.026,.41,.30,.07,.10,'dark');
 for(const x of [.20,.32,.44])b.box(x,.096,.41,.035,.055,.045,'yellow');
 b.box(0,.027,.41,.22,.005,.045,'yellow');
 return b.result();
}
function bridgeArch(length:number,deck=false){
 const b=new MeshBuilder(),height=Math.min(2.5,length*.19),half=length/2;
 const y=(x:number)=>.13+height*(1-(x/half)**2);
 if(deck){
  b.box(0,0,0,length,.13,.98,'concrete');
  b.box(0,.13,0,length,.035,.76,'dark');
  for(let x=-half+.25;x<half;x+=.6)b.box(x,.165,0,.26,.008,.035,'white');
 }
 const top=deck ? .17 : 0;
 for(const z of [-.42,.42]){
  b.box(0,top,z,length,.13,.065,'lightConcrete');
  for(let i=0;i<length;i++){
   const x=-half+i,x2=x+1,a=y(x)+top,c=y(x2)+top,t=.105,za=z-.055,zb=z+.055;
   const p:Vec[]=[[x,a,za],[x2,c,za],[x2,c+t,za],[x,a+t,za],[x,a,zb],[x2,c,zb],[x2,c+t,zb],[x,a+t,zb]];
   for(const f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])b.face(f.map(j=>p[j]),'teal');
   if(i>0)b.box(x,top+.12,z,.045,Math.max(.03,a-top-.12),.045,'steel');
   if(i%2===0)b.box(x+.5,top+.13,z,.045,.12,.045,'white');
  }
 }
 for(let i=1;i<length;i+=2){const x=-half+i,h=y(x)+top;b.box(x,h,0,.11,.08,.84,'steel');}
 return b.result();
}
function bridgePier(){const b=new MeshBuilder();b.box(0,0,0,.46,.39,.62,'concrete');b.box(0,.39,0,.72,.10,.76,'lightConcrete');return b.result();}
function bridgeBuildDeck(){const b=new MeshBuilder();b.box(0,0,0,1,.085,.94,'lightConcrete');for(const z of [-.40,.40]){b.box(0,0,z,1,.045,.08,'steel');b.box(-.34,.085,z,.045,.13,.045,'yellow');b.box(.34,.085,z,.045,.13,.045,'yellow');}return b.result();}
function bridgeMarker(){const b=new MeshBuilder();b.box(0,0,0,.75,.025,.75,'joint');for(const x of [-.32,.32]){b.box(x,.025,-.32,.055,.16,.055,'yellow');b.box(x,.025,.32,.055,.16,.055,'yellow');}return b.result();}
// Concrete gravity-dam blocks, spillway gates and a bank-side turbine house.
function damBlock(b:MeshBuilder,x:number,stage:number,gate:boolean){
 const a=x-.5,c=x+.5;
 if(stage===0){b.box(x,0,0,1,.20,.98,'concrete');b.box(x,.20,0,.98,.08,.78,'lightConcrete');return;}
 const section:Vec[]=[[a,0,-.49],[a,0,.49],[a,.60,.28],[a,.60,-.36],[c,0,-.49],[c,0,.49],[c,.60,.28],[c,.60,-.36]];
 for(const f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])b.face(f.map(i=>section[i]),'concrete');
 b.box(x,.10,.34,.12,.43,.20,'lightConcrete');
 if(gate){b.box(x,.13,.466,.65,.34,.05,'dark');for(const dx of [-.24,0,.24])b.box(x+dx,.13,.492,.035,.34,.022,'steel');}
 if(stage>=2){b.box(x,.60,0,1,.075,.98,'lightConcrete');for(const z of [-.43,.43]){b.box(x,.675,z,1,.08,.055,'concrete');b.box(x,.755,z,.045,.095,.045,'steel');}b.box(x,.68,-.38,.16,.025,.04,'yellow');}
}
function damWall(stage:number,gate=false){const b=new MeshBuilder();damBlock(b,0,stage,gate);return b.result();}
function hydroHouse(b:MeshBuilder,x:number,z:number){
 b.box(x,0,z,.97,.055,.97,'concrete');b.box(x,.055,z,.82,.38,.72,'lightConcrete');
 b.box(x,.435,z,.88,.075,.78,'roof');
 for(const dx of [-.24,0,.24]){b.box(x+dx,.15,z+.367,.14,.16,.025,'glass');b.box(x+dx,.16,z-.367,.14,.14,.025,'glass');}
 b.box(x,.055,z+.379,.15,.23,.025,'dark');
 for(const dx of [-.22,.22]){b.cylinder(x+dx,.51,z-.16,.075,.11,'steel',.06,8);b.box(x+dx,.51,z+.21,.16,.12,.17,'teal');}
 b.box(x,.055,z-.45,.65,.10,.12,'steel');
}
function hydroPlant(){const b=new MeshBuilder();hydroHouse(b,0,0);return b.result();}
function damPreview(){const b=new MeshBuilder();for(let x=-5;x<=5;x++)damBlock(b,x,2,x%3===0);b.box(0,.68,0,11,.016,.78,'dark');for(let x=-5;x<=5;x++)b.box(x,.70,0,.42,.008,.035,'white');hydroHouse(b,-5,1);return b.result();}
const cache=new Map<string,ReturnType<MeshBuilder['result']>>();
const factories:Record<string,()=>ReturnType<MeshBuilder['result']>>={'waterfront-pier':leisure,'ferry-terminal':passenger,'metro-power':power,'metro-site-power':power,'district-shore-leisure-link':()=>gangway(true),'district-shore-service-link':()=>gangway(false),'district-shore-leisure-head':()=>head(true),'district-shore-service-head':()=>head(false),'district-concrete-pad':slab,'district-bridge-pier':bridgePier,'district-bridge-marker':bridgeMarker,'landmark-hydro-plant':hydroPlant,'district-dam-foundation':()=>damWall(0),'district-dam-wall':()=>damWall(1),'district-dam-spillway':()=>damWall(1,true),'district-dam-complete':()=>damWall(2),'district-dam-spillway-complete':()=>damWall(2,true),'district-dam-preview':damPreview,'district-bridge-build-deck':bridgeBuildDeck,'district-bridge-preview':()=>bridgeArch(12,true),...Object.fromEntries(Array.from({length:21},(_,i)=>[ 'district-bridge-arch-'+(i+4),()=>bridgeArch(i+4)]))};
export const originalModelIds=Object.keys(factories);
export function originalModel(id:string){const factory=factories[id];if(!factory)return undefined;let result=cache.get(id);if(!result){result=factory();cache.set(id,result);}return result;}
