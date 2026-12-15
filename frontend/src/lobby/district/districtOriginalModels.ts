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
// Gravity dam: all section geometry shares an exact tile-wide footprint.
 // The roadway is exclusively the normal Kenney road mesh, never another
 // coplanar deck. Models are placed at roadDeckCorners minus DAM_BODY_DEPTH.
export const DAM_BODY_DEPTH=.88;
function damBlock(b:MeshBuilder,x:number,stage:number,gate:boolean,bank=false){
 const a=x-.5,c=x+.5;
 if(stage===0){b.box(x,0,0,1,.20,.98,'concrete');b.box(x,.20,0,.98,.08,.78,'lightConcrete');return;}
 // Continuous concrete body: top is .10 below the road datum, leaving clear
 // depth separation from the pavement, its markings and the sidewalk.
 const section:Vec[]=[[a,0,-.49],[a,0,.49],[a,.72,.44],[a,.72,-.44],[c,0,-.49],[c,0,.49],[c,.72,.44],[c,.72,-.44]];
 for(const f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])b.face(f.map(i=>section[i]),'concrete');
 if(!bank){
  // Dark recessed-looking gate fronts and discrete concrete buttresses.
  if(gate){b.box(x,.24,.448,.62,.40,.064,'dark');for(const dx of [-.21,0,.21])b.box(x+dx,.26,.484,.028,.35,.024,'steel');}
  for(const dx of [-.37,.37])b.box(x+dx,.12,.43,.105,.60,.12,'lightConcrete');
 }
 if(stage>=2){
  b.box(x,.72,0,1,.06,.98,'lightConcrete');
  if(!bank){
   // Parapets sit only on the outer sidewalk. They are separated vertically
   // from road top faces, and the vehicle envelope stays unobstructed.
   for(const z of [-.46,.46]){
    b.box(x,.805,z,1,.055,.065,'joint');
    b.box(x,.86,z,.065,.15,.058,'lightConcrete');
    b.box(x,.995,z,1,.055,.055,'steel');
   }
   if(gate){
    // Raised spillway drive housings, with a high crossbeam over the road.
    for(const z of [-.445,.445]){
     b.box(x,.80,z,.24,.52,.105,'concrete');
     b.box(x,1.32,z,.29,.12,.105,'teal');
     b.box(x,1.44,z,.31,.045,.105,'roof');
    }
    b.box(x,1.35,0,.16,.075,.78,'steel');
    b.box(x,1.435,0,.21,.08,.19,'teal');
   }
  }
 }
}
function damWall(stage:number,gate=false,bank=false){const b=new MeshBuilder();damBlock(b,0,stage,gate,bank);return b.result();}
function hydroHouse(b:MeshBuilder,x:number,z:number){
 b.box(x,0,z,.97,.055,.97,'concrete');b.box(x,.055,z,.82,.38,.72,'lightConcrete');
 b.box(x,.435,z,.88,.075,.78,'roof');
 for(const dx of [-.24,0,.24]){b.box(x+dx,.15,z+.367,.14,.16,.025,'glass');b.box(x+dx,.16,z-.367,.14,.14,.025,'glass');}
 b.box(x,.055,z+.379,.15,.23,.025,'dark');
 for(const dx of [-.22,.22]){b.cylinder(x+dx,.51,z-.16,.075,.11,'steel',.06,8);b.box(x+dx,.51,z+.21,.16,.12,.17,'teal');}
 b.box(x,.055,z-.45,.65,.10,.12,'steel');
}
function hydroPlant(){const b=new MeshBuilder();hydroHouse(b,0,0);return b.result();}
function damPreview(){const b=new MeshBuilder();for(let x=-5;x<=5;x++)damBlock(b,x,2,(x+4)%4===0,Math.abs(x)===5);b.box(0,DAM_BODY_DEPTH,0,11,.014,.80,'dark');for(let x=-5;x<=5;x++)b.box(x,DAM_BODY_DEPTH+.02,0,.42,.008,.035,'white');hydroHouse(b,-5,1);return b.result();}
// The central through-track stays completely clear; no floor/roof geometry
 // replaces the public railway. Two warehouse wings and a high gantry.
function freightHubModel(stage:number){
 const b=new MeshBuilder();
 for(const z of [-1.52,1.52]){
  b.box(0,0,z,4.96,.07,1.94,'concrete');
  for(const x of [-1.85,-.65,.55,1.75]){
   b.box(x,.075,z,.54,.31,.52,stage===0?'joint':x<0?'blue':'teal');
   if(stage>=1)b.box(x,.39,z,.54,.026,.52,'lightConcrete');
  }
 }
 if(stage>=1){
  for(const z of [-1.53,1.53]){
   for(const x of [-2.27,-.78,.78,2.27]){b.box(x,.075,z-.80,.12,1.02,.12,'steel');b.box(x,.075,z+.80,.12,1.02,.12,'steel');}
   b.box(0,.075,z,4.55,.65,1.48,'lightConcrete');
   for(const x of [-1.60,-.55,.50,1.55])b.box(x,.16,z+(z>0?.75:-.75),.65,.33,.045,'dark');
  }
 }
 if(stage>=2){
  // Raised clear-span roof bridges the central track without touching trains.
  b.box(0,1.10,0,4.96,.14,4.94,'roof');
  for(const x of [-2.28,-.76,.76,2.28])b.box(x,.93,0,.13,.14,4.76,'steel');
  for(const x of [-1.65,0,1.65])b.box(x,1.245,0,.55,.055,2.95,'glass');
  for(const z of [-1.05,1.05]){b.box(-1.85,.08,z,.12,.98,.12,'yellow');b.box(1.85,.08,z,.12,.98,.12,'yellow');b.box(0,.99,z,3.8,.12,.12,'yellow');}
  // Dispatcher office and loading apron at the outward road frontage.
  b.box(1.58,.075,1.96,1.35,.67,.91,'lightConcrete');b.box(1.58,.75,1.96,1.43,.08,.98,'roof');
  for(const x of [1.18,1.58,1.98])b.box(x,.38,2.425,.24,.21,.03,'glass');
  for(const x of [-1.65,-.65,.35]){b.box(x,.075,2.14,.55,.29,.62,'blue');b.box(x,.365,2.14,.55,.025,.62,'white');}
 }
 return b.result();
}
// Distinct civic models share a single tile-aligned footprint per project.
function civicBase(b:MeshBuilder,side=3,color='concrete'){b.box(0,0,0,side-.04,.20,side-.04,color);}
function civicTree(b:MeshBuilder,x:number,z:number,y=.20,scale=1){
 b.cylinder(x,y,z,.045*scale,.35*scale,'woodEdge',.032*scale,6);
 b.cylinder(x,y+.22*scale,z,.22*scale,.30*scale,'green',.09*scale,7);
 b.cylinder(x,y+.44*scale,z,.14*scale,.16*scale,'green',.02*scale,7);
}
function earlyMarket(){const b=new MeshBuilder();civicBase(b);
 for(const x of [-1.17,0,1.17])for(const z of [-1.17,0,1.17]){if(x===0&&z===0)continue;b.box(x,.201,z,.88,.025,.88,'lightConcrete');}
 b.cylinder(0,.20,0,.50,.13,'lightConcrete',.50,12);b.cylinder(0,.333,0,.41,.018,'blue',.41,12);b.cylinder(0,.35,0,.075,.36,'concrete',.075,8);b.cylinder(0,.71,0,.19,.075,'lightConcrete',.11,8);
 for(const z of [-1.02,1.02])for(const x of [-.84,.84]){
  b.box(x,.21,z,.52,.28,.35,'wood');for(const dx of [-.22,.22])for(const dz of [-.14,.14])b.box(x+dx,.21,z+dz,.032,.58,.032,'woodEdge');
  for(let i=0;i<5;i++){const dx=(i-2)*.116;b.box(x+dx,.79,z,.113,.035,.49,i%2?'white':z<0?'red':'teal');}
 }
 for(const x of [-1.30,1.30])civicTree(b,x,0,.20,.75);return b.result();}
function historicTower(){const b=new MeshBuilder();civicBase(b,1);
 b.cylinder(0,.20,0,.25,.20,'lightConcrete',.23,12);b.cylinder(0,.40,0,.19,.74,'woodEdge',.22,10);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;b.box(Math.cos(a)*.215,.63,Math.sin(a)*.215,.065,.16,.065,'dark');}
 b.cylinder(0,1.14,0,.28,.12,'lightConcrete',.40,12);b.cylinder(0,1.26,0,.40,.42,'teal',.40,12);
 b.cylinder(0,1.68,0,.44,.10,'roof',.31,12);b.cylinder(0,1.78,0,.31,.23,'roof',.015,12);b.box(0,.20,.23,.13,.25,.04,'dark');return b.result();}
function earlyGarden(){const b=new MeshBuilder();civicBase(b,3,'green');
 b.box(0,.201,0,2.88,.025,.22,'lightConcrete');b.box(0,.201,0,.22,.025,2.88,'lightConcrete');
 for(const x of [-.89,.89])for(const z of [-.89,.89]){b.box(x,.205,z,.77,.04,.77,'woodEdge');b.box(x,.247,z,.68,.025,.68,'green');}
 b.box(0,.22,-.78,1.32,.37,.78,'glass');for(const x of [-.67,-.34,0,.34,.67]){b.box(x,.22,-.78,.035,.41,.82,'steel');}
 b.face([[-.69,.59,-1.19],[.69,.59,-1.19],[.69,.88,-.78],[-.69,.88,-.78]],'glass');b.face([[-.69,.88,-.78],[.69,.88,-.78],[.69,.59,-.37],[-.69,.59,-.37]],'glass');
 b.box(0,.88,-.78,1.42,.035,.04,'steel');b.box(0,.22,-.36,.22,.31,.04,'dark');
 b.cylinder(0,.21,.76,.35,.08,'lightConcrete',.35,12);b.cylinder(0,.292,.76,.30,.015,'blue',.30,12);
 return b.result();}
function gardenTree(){const b=new MeshBuilder();civicTree(b,0,0,0,1);return b.result();}
function panorama(){const b=new MeshBuilder();civicBase(b,3,'concrete');
 for(const x of [-.48,.48])for(const z of [-.48,.48]){b.box(x,.20,z,.24,.14,.24,'lightConcrete');b.box(x,.34,z,.15,1.94,.15,'woodEdge');}
 for(let i=0;i<6;i++)b.box(0,.25+i*.27,.49-i*.13,.43,.075,.32,'wood');
 b.box(0,2.24,0,1.58,.13,1.58,'wood');
 for(const z of [-.75,.75])b.box(0,2.37,z,1.58,.25,.055,'steel');for(const x of [-.75,.75])b.box(x,2.37,0,.055,.25,1.58,'steel');
 for(const x of [-.62,.62])for(const z of [-.62,.62])b.box(x,2.37,z,.075,.68,.075,'woodEdge');
 b.box(0,3.05,0,1.74,.12,1.74,'roof');b.cylinder(0,3.17,0,.40,.09,'steel',.29,8);
 b.box(.92,.20,.88,.65,.36,.53,'lightConcrete');b.box(.92,.56,.88,.73,.08,.61,'roof');return b.result();}
function busExchange(){const b=new MeshBuilder();civicBase(b);
 for(const z of [-.96,0,.96]){
  b.box(0,.201,z,2.84,.025,.60,'dark');for(const x of [-.98,-.28,.42,1.12])b.box(x,.227,z,.35,.009,.025,'white');
  b.box(0,.23,z+.37,2.66,.08,.20,'lightConcrete');
  for(const x of [-1.04,0,1.04])b.box(x,.31,z+.37,.055,.52,.065,'steel');
  b.box(0,.83,z+.37,2.70,.065,.32,'teal');
 }
 b.box(-1.18,.23,-1.13,.37,.45,.42,'lightConcrete');b.box(-1.18,.68,-1.13,.43,.07,.49,'roof');
 b.box(1.23,.23,-1.18,.09,.66,.08,'steel');b.box(1.23,.78,-1.18,.23,.14,.06,'blue');return b.result();}
function quarry(){const b=new MeshBuilder();
 // Terraced stone walls, an exposed central excavation, and loading bins.
 b.box(0,0,0,2.96,.14,2.96,'joint');
 for(const z of [-1.12,1.12]){b.box(0,.14,z,2.85,.30,.68,'concrete');b.box(0,.44,z,2.85,.17,.34,'lightConcrete');}
 for(const x of [-1.15,1.15]){b.box(x,.14,0,.56,.25,1.56,'concrete');b.box(x,.39,0,.31,.16,1.56,'lightConcrete');}
 b.box(0,.145,0,1.66,.04,1.36,'woodEdge');
 for(let i=0;i<7;i++){const x=((i*7)%11-5)*.11,z=((i*3)%9-4)*.11;b.cylinder(x,.19,z,.13+(i%3)*.035,.10+(i%2)*.11,'lightConcrete',.06,5);}
 b.box(.87,.60,-.94,.70,.38,.48,'teal');b.box(.87,.98,-.94,.76,.07,.54,'roof');
 for(let i=0;i<6;i++)b.box(-.58+i*.21,.19+i*.085,.15,.25,.085,.29,'steel');
 b.box(.77,.14,.57,.60,.24,.52,'yellow');b.box(.77,.38,.57,.38,.21,.37,'dark');return b.result();}
function civicConstruction(){const b=new MeshBuilder();civicBase(b,1,'joint');b.box(-.20,.20,0,.25,.22,.45,'blue');b.box(.22,.20,.14,.22,.16,.22,'wood');for(const x of [-.42,.42])for(const z of [-.42,.42])b.box(x,.20,z,.035,.20,.035,'yellow');return b.result();}
const cache=new Map<string,ReturnType<MeshBuilder['result']>>();
const factories:Record<string,()=>ReturnType<MeshBuilder['result']>>={'landmark-market-square':earlyMarket,'landmark-water-tower':historicTower,'landmark-botanical-garden':earlyGarden,'landmark-observatory':panorama,'landmark-bus-exchange':busExchange,'landmark-quarry':quarry,'district-early-garden-tree':gardenTree,'district-early-construction':civicConstruction,'waterfront-pier':leisure,'ferry-terminal':passenger,'metro-power':power,'metro-site-power':power,'district-shore-leisure-link':()=>gangway(true),'district-shore-service-link':()=>gangway(false),'district-shore-leisure-head':()=>head(true),'district-shore-service-head':()=>head(false),'district-concrete-pad':slab,'district-bridge-pier':bridgePier,'district-bridge-marker':bridgeMarker,'landmark-hydro-plant':hydroPlant,'landmark-freight-hub':()=>freightHubModel(2),'district-hub-yard':()=>freightHubModel(0),'district-hub-frame':()=>freightHubModel(1),'district-dam-foundation':()=>damWall(0),'district-dam-wall':()=>damWall(1),'district-dam-spillway':()=>damWall(1,true),'district-dam-complete':()=>damWall(2),'district-dam-spillway-complete':()=>damWall(2,true),'district-dam-abutment':()=>damWall(2,false,true),'district-dam-preview':damPreview,'district-bridge-build-deck':bridgeBuildDeck,'district-bridge-preview':()=>bridgeArch(12,true),...Object.fromEntries(Array.from({length:21},(_,i)=>[ 'district-bridge-arch-'+(i+4),()=>bridgeArch(i+4)]))};
export const originalModelIds=Object.keys(factories);
export function originalModel(id:string){const factory=factories[id];if(!factory)return undefined;let result=cache.get(id);if(!result){result=factory();cache.set(id,result);}return result;}
