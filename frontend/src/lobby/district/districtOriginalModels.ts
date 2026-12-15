// Original procedural low-poly meshes for Midnight District. No external artwork.
// Geometry is shared by the world renderer and the catalog renderer.
import {materialPalette,parseObj} from './districtModel';

type Vec=[number,number,number];
const colors:Record<string,Vec>={concrete:[.52,.55,.57],joint:[.32,.36,.38],lightConcrete:[.68,.71,.70],wood:[.69,.49,.30],woodEdge:[.43,.30,.21],steel:[.37,.46,.51],dark:[.20,.26,.30],white:[.86,.89,.87],teal:[.24,.57,.60],blue:[.32,.53,.66],glass:[.36,.63,.72],green:[.35,.58,.35],yellow:[.95,.72,.24],red:[.70,.31,.23],roof:[.29,.35,.40],sand:[.74,.67,.53],brick:[.57,.35,.27],paving:[.59,.61,.58],foliage:[.24,.44,.28],flower:[.83,.56,.61],copper:[.58,.72,.64],light:[.96,.89,.68],gravel:[.46,.45,.42]};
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
// Small, reusable details use the same material atlas and static mesh as
// the parent structure. No extra scene objects, textures or draw calls.
function roofVent(b:MeshBuilder,x:number,y:number,z:number,w:number,d:number,h:number){
 b.box(x,y,z,w,h,d,'steel');
 b.box(x,y+h,z,w*1.08,h*.18,d*1.08,'lightConcrete');
 for(const dx of [-.24,0,.24])b.box(x+dx*w,y+h*.32,z+d/2+.003,w*.11,h*.42,.006,'dark');
}
function ring(b:MeshBuilder,x:number,y:number,z:number,outer:number,inner:number,h:number,mat:string,segments=12){
 for(let i=0;i<segments;i++){
  const a=i*Math.PI*2/segments,c=(i+1)*Math.PI*2/segments;
  const point=(r:number,angle:number,dy:number):Vec=>[x+Math.cos(angle)*r,y+dy,z+Math.sin(angle)*r];
  b.face([point(outer,a,h),point(inner,a,h),point(inner,c,h),point(outer,c,h)],mat);
  b.face([point(outer,a,0),point(outer,a,h),point(outer,c,h),point(outer,c,0)],mat);
  b.face([point(inner,c,0),point(inner,c,h),point(inner,a,h),point(inner,a,0)],mat);
 }
}
function bollard(b:MeshBuilder,x:number,y:number,z:number,h=.14){
 b.box(x,y,z,.048,h,.048,'steel');
 b.box(x,y+h*.72,z,.052,h*.14,.052,'yellow');
}
function lantern(b:MeshBuilder,x:number,y:number,z:number,h=.30){
 b.box(x,y,z,.027,h,.027,'steel');
 b.box(x,y+h,z,.075,.045,.075,'light');
 b.box(x,y+h+.045,z,.085,.018,.085,'roof');
}
function bench(b:MeshBuilder,x:number,y:number,z:number,w=.34){
 for(const dx of [-w*.32,w*.32])b.box(x+dx,y,z,.035,.075,.10,'steel');
 b.box(x,y+.075,z,w,.035,.13,'wood');
 b.box(x,y+.11,z-.056,w,.085,.027,'wood');
}
function container(b:MeshBuilder,x:number,y:number,z:number,w:number,h:number,d:number,mat:string){
 b.box(x,y,z,w,h,d,mat);
 for(const dx of [-.35,-.12,.12,.35])b.box(x+dx*w,y+.025*h,z+d/2+.002,w*.035,h*.90,.004,'steel');
 b.box(x,y+h*.85,z+d/2+.005,w*.90,h*.055,.006,'lightConcrete');
 for(const dx of [-.45,.45])b.box(x+dx*w,y+h*.07,z-d/2-.002,w*.04,h*.86,.004,'joint');
}
// A diagonal brace in the X/Y plane, with finite rectangular thickness.
function brace(b:MeshBuilder,x1:number,y1:number,x2:number,y2:number,z:number,w:number,d:number,mat='steel'){
 const len=Math.hypot(x2-x1,y2-y1);if(len<.001)return;
 const dx=-(y2-y1)*w/(2*len),dy=(x2-x1)*w/(2*len),a=z-d/2,c=z+d/2;
 const q:Vec[]=[[x1+dx,y1+dy,a],[x2+dx,y2+dy,a],[x2-dx,y2-dy,a],[x1-dx,y1-dy,a],[x1+dx,y1+dy,c],[x2+dx,y2+dy,c],[x2-dx,y2-dy,c],[x1-dx,y1-dy,c]];
 for(const face of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])b.face(face.map(i=>q[i]),mat);
}
function rails(b:MeshBuilder,wood:boolean,length:number,width:number,level=.09){
 const m=wood?'woodEdge':'steel';
 for(const x of [-width/2,width/2]){
  for(const z of [-length*.40,0,length*.40])b.box(x,level,z,.035,.15,.035,m);
  b.box(x,level+.13,0,.035,.035,length,m);
  b.box(x,level+.055,0,.018,.018,length*.94,wood?'woodEdge':'steel');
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
 // Fascia, canopy seams, mooring posts and slim waterside lights.
 for(const x of [-.44,.44]){
  b.box(x,.025,0,.045,.043,.86,'steel');
  bollard(b,x,.116,-.405,.105);lantern(b,x,.116,.12,.22);
  b.box(x,.116,-.015,.025,.07,.30,'woodEdge');
 }
 for(const x of [-.22,0,.22])b.box(x,.425,-.15,.016,.009,.35,'teal');
 b.box(0,.35,.089,.69,.022,.014,'white');
 b.box(0,.12,-.405,.26,.055,.07,'woodEdge');
 for(const x of [-.08,.08])b.box(x,.175,-.405,.07,.036,.055,'sand');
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
 for(const x of [-.33,-.12,.12,.33]){
  b.box(x,.17,.045,.018,.14,.012,'steel');
  b.box(x,.108,.405,.045,.043,.048,'steel');
 }
 b.box(-.28,.106,.20,.17,.065,.09,'steel');
 b.box(-.28,.171,.16,.17,.070,.022,'blue');
 b.box(.28,.11,.27,.11,.10,.035,'teal');b.box(.28,.21,.27,.12,.016,.04,'light');
 roofVent(b,-.23,.445,-.24,.17,.13,.06);
 b.box(.24,.445,-.25,.17,.026,.13,'glass');
 b.box(0,.47,-.07,.26,.055,.028,'blue');
 for(const x of [-.43,.43])b.box(x,.03,0,.045,.035,.82,'joint');
 return b.result();
}
function gangway(wood:boolean){
 const b=new MeshBuilder(),w=wood?.62:.54;
 b.box(0,0,0,w,.055,1,wood?'woodEdge':'steel');b.box(0,.055,0,w,.025,1,wood?'wood':'lightConcrete');
 for(let i=0;i<7;i++)b.box(0,.080,-.43+i*.143,w-.035,.007,.018,wood?'woodEdge':'steel');
 rails(b,wood,.96,w-.035,.08);
 for(const x of [-w/2+.025,w/2-.025])for(const z of [-.34,.34])b.box(x,.012,z,.042,.032,.17,wood?'woodEdge':'joint');
 return b.result();
}
function head(wood:boolean){
 const b=new MeshBuilder();
 b.box(0,0,0,.96,.09,.55,wood?'woodEdge':'steel');
 b.box(0,.09,0,.96,.03,.55,wood?'wood':'concrete');
 for(const x of [-.39,.39]){b.box(x,.12,-.17,.06,.10,.06,wood?'woodEdge':'yellow');b.box(x,.12,.17,.06,.10,.06,wood?'woodEdge':'yellow');}
 if(wood){b.box(-.25,.12,-.08,.21,.07,.10,'woodEdge');b.box(.25,.12,-.08,.21,.07,.10,'woodEdge');}
 else{b.box(0,.12,.22,.88,.012,.035,'yellow');for(const x of [-.32,.32])b.cylinder(x,.12,0,.035,.08,'dark',.035,8);}
 for(const x of [-.43,.43])b.box(x,.023,0,.07,.044,.48,'joint');
 for(const x of [-.12,.12])b.box(x,.121,-.235,.055,.009,.05,wood?'woodEdge':'yellow');
 return b.result();
}
function slab(){
 const b=new MeshBuilder();
 b.box(0,0,0,1,.035,1,'joint');b.box(0,.035,0,.985,.025,.985,'concrete');
 for(const x of [-.25,.25])b.box(x,.0602,0,.007,.0008,.96,'joint');
 for(const z of [-.25,.25])for(const x of [-.366,0,.366])b.box(x,.0602,z,x===0?.492:.224,.0008,.007,'joint');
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
 // Turbine hall cladding, loading doors and rooftop mechanical plant.
 for(const x of [-.42,-.27,-.12,.03,.17])b.box(x,.044,.139,.014,.194,.015,'steel');
 for(const x of [-.31,.04]){
  b.box(x,.036,.294,.13,.083,.012,'lightConcrete');
  roofVent(b,x,.281,.089,.075,.071,.034);
 }
 for(const x of [-.40,-.24]){b.cylinder(x,.17,-.40,.037,.012,'steel',.037,8);b.cylinder(x,.255,-.40,.034,.011,'steel',.034,8);}
 for(const x of [.28,.43]){
  b.cylinder(x,.051,-.27,.080,.012,'joint',.079,10);
  b.cylinder(x,.234,-.27,.070,.012,'steel',.072,10);
 }
 for(const x of [.25,.42]){b.box(x,.051,.13,.025,.028,.21,'steel');b.box(x,.026,.34,.12,.014,.055,'lightConcrete');}
 for(const x of [-.45,-.30,-.15,0,.15,.30,.45])b.box(x,.026,.475,.018,.055,.018,'steel');
 b.box(0,.070,.475,.92,.012,.012,'steel');
 for(const x of [-.37,-.10,.10])b.box(x,.027,.365,.095,.006,.014,'white');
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
   if(i>0&&i<length-1){
    b.box(x,a+.019,z,.13,.065,.13,'steel');
    b.box(x,top+.13,z,.11,.04,.10,'joint');
    if(i%2===1&&Math.min(a,c)>.54)brace(b,x+.06,top+.18,x2-.09,c-.025,z,.038,.045,'steel');
   }
   if(i%3===1&&i<length-1&&y(x+.5)>.67){
    b.box(x+.5,top+.13,z,.032,.46,.032,'steel');
    b.box(x+.5,top+.59,z*.89,.12,.042,.09,'light');
   }
  }
 }
 for(let i=1;i<length;i+=2){const x=-half+i,h=y(x)+top;b.box(x,h,0,.11,.08,.84,'steel');}
 return b.result();
}
function bridgePier(){const b=new MeshBuilder();b.box(0,0,0,.46,.39,.62,'concrete');b.box(0,.39,0,.72,.10,.76,'lightConcrete');b.box(0,0,0,.55,.055,.70,'joint');for(const z of [-.32,.32]){b.box(0,.08,z,.27,.045,.025,'lightConcrete');b.box(0,.29,z,.39,.024,.021,'joint');}return b.result();}
function bridgeBuildDeck(){const b=new MeshBuilder();b.box(0,0,0,1,.085,.94,'lightConcrete');for(const z of [-.40,.40]){b.box(0,0,z,1,.045,.08,'steel');b.box(-.34,.085,z,.045,.13,.045,'yellow');b.box(.34,.085,z,.045,.13,.045,'yellow');b.box(0,.187,z,.68,.025,.025,'yellow');}return b.result();}
function bridgeMarker(){const b=new MeshBuilder();b.box(0,0,0,.75,.025,.75,'joint');for(const x of [-.32,.32]){b.box(x,.025,-.32,.055,.16,.055,'yellow');b.box(x,.025,.32,.055,.16,.055,'yellow');}for(const z of [-.32,.32]){b.box(0,.075,z,.60,.025,.02,'yellow');b.box(0,.148,z,.60,.025,.02,'yellow');}return b.result();}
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
  // Recessed-looking seam bands follow the face, below the roadway.
  for(const z of [-.482,.482])b.box(x,.105,z,.82,.035,.019,'joint');
  if(gate){for(const y of [.32,.45,.58])b.box(x,y,.489,.53,.018,.009,'steel');}
  else{for(const dx of [-.18,.18])b.box(x+dx,.20,-.471,.10,.19,.021,'joint');}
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
    for(const z of [-.445,.445]){
     b.box(x+.124,1.34,z,.013,.072,.077,'dark');
     for(const dz of [-.025,.025])b.box(x+.134,1.36,z+dz,.006,.035,.012,'yellow');
    }
    b.box(x,1.515,0,.18,.025,.15,'steel');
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
 for(const dx of [-.37,-.12,.12,.37])b.box(x+dx,.095,z+.373,.018,.28,.018,'steel');
 for(const dx of [-.27,.27]){b.box(x+dx,.065,z+.425,.15,.025,.07,'joint');b.box(x+dx,.51,z+.06,.13,.045,.09,'steel');}
 b.box(x,.055,z+.43,.20,.038,.10,'lightConcrete');b.box(x,.093,z+.43,.15,.025,.075,'concrete');
 b.box(x,.40,z+.392,.34,.031,.018,'teal');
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
   container(b,x,.075,z,.54,.31,.52,stage===0?'joint':x<0?'blue':'teal');
   if(stage>=1)b.box(x,.39,z,.54,.026,.52,'lightConcrete');
  }
 }
 if(stage>=1){
  for(const z of [-1.53,1.53]){
   for(const x of [-2.27,-.78,.78,2.27]){b.box(x,.075,z-.80,.12,1.02,.12,'steel');b.box(x,.075,z+.80,.12,1.02,.12,'steel');}
   b.box(0,.075,z,4.55,.65,1.48,'lightConcrete');
   for(const x of [-1.60,-.55,.50,1.55]){
    const side=z>0?1:-1;const face=z+side*.75;
    b.box(x,.16,face,.65,.33,.045,'dark');
    for(const y of [.23,.32,.41])b.box(x,y,face+side*.024,.57,.018,.008,'steel');
    b.box(x,.51,face,.75,.035,.07,'teal');
    for(const dx of [-.34,.34])b.box(x+dx,.075,face,.033,.46,.062,'lightConcrete');
   }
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
  for(const x of [-1.65,-.65,.35]){container(b,x,.075,2.14,.55,.29,.62,'blue');b.box(x,.365,2.14,.55,.025,.62,'white');}
  for(const x of [-1.9,-.6,.6,1.9])for(const z of [-2.08,2.08])roofVent(b,x,1.24,z,.34,.28,.105);
  for(const z of [-2.43,2.43])b.box(0,1.11,z,4.90,.075,.055,'teal');
  for(const x of [-2.32,2.32])for(const z of [-1.65,1.65]){b.box(x,.075,z,.075,.32,.075,'yellow');b.box(x,.395,z,.085,.035,.085,'light');}
  for(const x of [-1.94,-.94,.06])b.box(x,.071,2.44,.025,.008,.075,'yellow');
  b.box(1.58,.75,2.425,.81,.065,.035,'teal');
  for(const x of [1.32,1.84])b.box(x,.83,1.97,.23,.055,.22,'steel');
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
 for(const x of [-1.30,1.30])civicTree(b,x,0,.20,.75);
 for(const x of [-1.41,1.41])for(const z of [-.55,.55])bollard(b,x,.20,z,.14);
 for(const z of [-1.38,1.38])lantern(b,0,.20,z,.42);
 for(const x of [-.86,.86]){bench(b,x,.226,0,.29);for(const z of [-1.02,1.02]){b.box(x,.49,z,.43,.028,.29,'sand');for(const dx of [-.14,0,.14])b.box(x+dx,.518,z,.078,.052,.11,dx===0?'green':'red');}}
 for(const x of [-.47,.47])for(const z of [-.47,.47])b.box(x,.205,z,.16,.018,.16,'paving');
 ring(b,0,.328,0,.46,.417,.027,'white');b.cylinder(0,.785,0,.075,.065,'blue',.025,7);
 return b.result();}
function historicTower(){const b=new MeshBuilder();civicBase(b,1);
 b.cylinder(0,.20,0,.25,.20,'lightConcrete',.23,12);b.cylinder(0,.40,0,.19,.74,'woodEdge',.22,10);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;b.box(Math.cos(a)*.215,.63,Math.sin(a)*.215,.065,.16,.065,'dark');}
 b.cylinder(0,1.14,0,.28,.12,'lightConcrete',.40,12);b.cylinder(0,1.26,0,.40,.42,'teal',.40,12);
 b.cylinder(0,1.68,0,.44,.10,'roof',.31,12);b.cylinder(0,1.78,0,.31,.23,'roof',.015,12);b.box(0,.20,.23,.13,.25,.04,'dark');
 // Masonry courses and a segmented tank, with maintenance ladder and valve.
 for(const y of [.49,.72,.94])b.cylinder(0,y,0,.224,.022,'brick',.225,10);
 for(const y of [1.29,1.57,1.64])b.cylinder(0,y,0,.406,.022,'steel',.406,12);
 for(const x of [-.055,.055])b.box(x,.46,.24,.017,.70,.021,'steel');
 for(let i=0;i<6;i++)b.box(0,.48+i*.11,.25,.11,.015,.017,'steel');
 b.box(0,.20,.32,.20,.04,.15,'lightConcrete');
 b.cylinder(.31,.20,-.21,.042,.21,'steel',.042,8);b.cylinder(.31,.41,-.21,.063,.025,'red',.063,8);
 return b.result();}
function earlyGarden(){const b=new MeshBuilder();civicBase(b,3,'green');
 b.box(0,.201,0,2.88,.025,.22,'lightConcrete');b.box(0,.201,0,.22,.025,2.88,'lightConcrete');
 for(const x of [-.89,.89])for(const z of [-.89,.89]){b.box(x,.205,z,.77,.04,.77,'woodEdge');b.box(x,.247,z,.68,.025,.68,'green');}
 b.box(0,.22,-.78,1.32,.37,.78,'glass');for(const x of [-.67,-.34,0,.34,.67]){b.box(x,.22,-.78,.035,.41,.82,'steel');}
 b.face([[-.69,.59,-1.19],[.69,.59,-1.19],[.69,.88,-.78],[-.69,.88,-.78]],'glass');b.face([[-.69,.88,-.78],[.69,.88,-.78],[.69,.59,-.37],[-.69,.59,-.37]],'glass');
 b.box(0,.88,-.78,1.42,.035,.04,'steel');b.box(0,.22,-.36,.22,.31,.04,'dark');
 b.cylinder(0,.21,.76,.35,.08,'lightConcrete',.35,12);b.cylinder(0,.292,.76,.30,.015,'blue',.30,12);
 // Repeated glazing mullions and ridge ribs, flower beds and garden benches.
 for(const x of [-.62,-.31,0,.31,.62]){b.box(x,.24,-1.194,.024,.34,.016,'steel');b.box(x,.24,-.366,.024,.34,.018,'steel');
  b.face([[x-.012,.598,-1.196],[x+.012,.598,-1.196],[x+.012,.889,-.78],[x-.012,.889,-.78]],'steel');
  b.face([[x-.012,.889,-.78],[x+.012,.889,-.78],[x+.012,.598,-.364],[x-.012,.598,-.364]],'steel');
 }
 for(const x of [-.9,.9])for(const z of [.66,1.10])for(const dx of [-.18,0,.18])b.cylinder(x+dx,.272,z,.045,.06,dx===0?'flower':'foliage',.025,5);
 for(const x of [-.43,.43])bench(b,x,.226,.16,.29);
 for(const x of [-1.36,1.36])for(const z of [-.38,.38])b.box(x,.20,z,.10,.15,.10,'foliage');
 lantern(b,-.30,.226,1.31,.32);lantern(b,.30,.226,1.31,.32);
 return b.result();}
function gardenTree(){const b=new MeshBuilder();civicTree(b,0,0,0,1);return b.result();}
function panorama(){const b=new MeshBuilder();civicBase(b,3,'concrete');
 for(const x of [-.48,.48])for(const z of [-.48,.48]){b.box(x,.20,z,.24,.14,.24,'lightConcrete');b.box(x,.34,z,.15,1.94,.15,'woodEdge');}
 for(let i=0;i<6;i++)b.box(0,.25+i*.27,.49-i*.13,.43,.075,.32,'wood');
 b.box(0,2.24,0,1.58,.13,1.58,'wood');
 for(const z of [-.75,.75])b.box(0,2.37,z,1.58,.25,.055,'steel');for(const x of [-.75,.75])b.box(x,2.37,0,.055,.25,1.58,'steel');
 for(const x of [-.62,.62])for(const z of [-.62,.62])b.box(x,2.37,z,.075,.68,.075,'woodEdge');
 b.box(0,3.05,0,1.74,.12,1.74,'roof');b.cylinder(0,3.17,0,.40,.09,'steel',.29,8);
 b.box(.92,.20,.88,.65,.36,.53,'lightConcrete');b.box(.92,.56,.88,.73,.08,.61,'roof');
 // Cross-braced timber legs, landing details, viewing instruments and kiosk.
 for(const z of [-.48,.48]){brace(b,-.42,.39,.42,1.28,z,.065,.07,'wood');brace(b,.42,1.29,-.42,2.14,z,.065,.07,'wood');}
 for(const x of [-.52,.52])for(const z of [-.48,.48])b.box(x,.39,z,.043,1.80,.043,'steel');
 for(const x of [-.45,0,.45]){b.box(x,2.38,-.69,.035,.20,.035,'steel');b.box(x,2.61,-.69,.04,.035,.04,'lightConcrete');}
 b.box(.28,2.37,.41,.07,.36,.07,'steel');b.box(.28,2.73,.41,.23,.085,.10,'dark');b.box(.38,2.745,.41,.055,.055,.09,'glass');
 b.box(.92,.29,1.151,.27,.16,.024,'glass');b.box(.92,.20,.604,.19,.24,.025,'dark');roofVent(b,.90,.64,.91,.19,.17,.075);
 for(const x of [-1.22,-.92])b.box(x,.20,.96,.22,.028,.56,'paving');
 bench(b,-.92,.23,.96,.36);lantern(b,-1.22,.20,-1.24,.40);return b.result();}
function busExchange(){const b=new MeshBuilder();civicBase(b);
 for(const z of [-.96,0,.96]){
  b.box(0,.201,z,2.84,.025,.60,'dark');for(const x of [-.98,-.28,.42,1.12])b.box(x,.227,z,.35,.009,.025,'white');
  b.box(0,.23,z+.37,2.66,.08,.20,'lightConcrete');
  for(const x of [-1.04,0,1.04])b.box(x,.31,z+.37,.055,.52,.065,'steel');
  b.box(0,.83,z+.37,2.70,.065,.32,'teal');
  b.box(0,.895,z+.37,2.68,.024,.16,'lightConcrete');
  for(const x of [-.68,.68]){b.box(x,.31,z+.39,.43,.045,.14,'steel');b.box(x,.355,z+.43,.43,.095,.022,'blue');}
  for(const x of [-1.02,1.02]){b.box(x,.56,z+.28,.19,.12,.018,'blue');b.box(x,.60,z+.268,.12,.026,.008,'light');}
  for(const x of [-1.32,1.32])b.box(x,.231,z,.055,.009,.48,'yellow');
 }
 b.box(-1.18,.23,-1.13,.37,.45,.42,'lightConcrete');b.box(-1.18,.68,-1.13,.43,.07,.49,'roof');
 b.box(1.23,.23,-1.18,.09,.66,.08,'steel');b.box(1.23,.89,-1.18,.23,.14,.06,'blue');
 b.box(1.23,.925,-1.214,.15,.055,.008,'light');
 b.box(-1.18,.35,-.912,.24,.18,.02,'glass');b.box(-1.18,.75,-1.13,.23,.04,.28,'steel');
 for(const x of [-.96,-.84,-.72])b.box(x,.231,-1.37,.055,.009,.15,'white');
 return b.result();}
function quarry(){const b=new MeshBuilder();
 // Terraced stone walls, an exposed central excavation, and loading bins.
 b.box(0,0,0,2.96,.14,2.96,'joint');
 for(const z of [-1.12,1.12]){b.box(0,.14,z,2.85,.30,.68,'concrete');b.box(0,.44,z,2.85,.17,.34,'lightConcrete');}
 for(const x of [-1.15,1.15]){b.box(x,.14,0,.56,.25,1.56,'concrete');b.box(x,.39,0,.31,.16,1.56,'lightConcrete');}
 b.box(0,.145,0,1.66,.04,1.36,'woodEdge');
 for(let i=0;i<7;i++){const x=((i*7)%11-5)*.11,z=((i*3)%9-4)*.11;b.cylinder(x,.19,z,.13+(i%3)*.035,.10+(i%2)*.11,'lightConcrete',.06,5);}
 b.box(.87,.60,-.94,.70,.38,.48,'teal');b.box(.87,.98,-.94,.76,.07,.54,'roof');
 for(let i=0;i<6;i++)b.box(-.58+i*.21,.19+i*.085,.15,.25,.085,.29,'steel');
 b.box(.77,.14,.57,.60,.24,.52,'yellow');b.box(.77,.38,.57,.38,.21,.37,'dark');
 // Exposed strata, stockpile, crusher, belt guides and equipment cabin.
 for(const x of [-.92,-.31,.31,.92])for(const z of [-.80,.80])b.box(x,.29,z,.44,.035,.024,'sand');
 for(const z of [-1.34,1.34])b.box(0,.463,z,2.50,.022,.027,'gravel');
 for(let i=0;i<5;i++){const x=-.58+i*.21,y=.28+i*.085;for(const z of [.005,.295])b.box(x,y,z,.18,.027,.024,'yellow');}
 b.box(.87,.75,-.694,.39,.15,.023,'glass');roofVent(b,.88,1.05,-.94,.28,.17,.08);
 b.box(.77,.59,.57,.41,.06,.40,'steel');b.box(.77,.46,.767,.23,.09,.022,'glass');
 for(const x of [.53,1.01])b.box(x,.15,.86,.14,.09,.10,'joint');
 for(let i=0;i<4;i++)b.cylinder(-.89+i*.20,.19,-.45,.14,.11+(i%2)*.08,'gravel',.04,5);
 return b.result();}
function civicConstruction(){const b=new MeshBuilder();civicBase(b,1,'joint');container(b,-.20,.20,0,.25,.22,.45,'blue');b.box(.22,.20,.14,.22,.16,.22,'wood');for(const x of [-.42,.42])for(const z of [-.42,.42])b.box(x,.20,z,.035,.20,.035,'yellow');for(const z of [-.42,.42])b.box(0,.33,z,.84,.022,.022,'yellow');for(const z of [-.22,-.12])b.box(.23,.20,z,.20,.07,.075,'concrete');return b.result();}
// Preview-only road samples; connected in-world road geometry is unchanged.
function roadSample(kind:string){
 const b=new MeshBuilder(),country=kind==='country-road',highway=kind==='highway',avenue=kind==='avenue';
 b.box(0,0,0,1,.045,1,country?'gravel':'concrete');
 b.box(0,.045,0,1,.016,country?.65:highway?.94:avenue?.82:.70,country?'sand':'dark');
 if(!country){
  const edge=highway?.43:avenue?.37:.32;
  for(const z of [-edge,edge])b.box(0,.062,z,1,.005,.014,highway?'yellow':'white');
  if(highway||avenue){for(const z of [-.22,.22])for(const x of [-.34,0,.34])b.box(x,.063,z,.17,.005,.015,'white');b.box(0,.063,0,1,.006,.035,highway?'yellow':'concrete');}
  else for(const x of [-.33,0,.33])b.box(x,.063,0,.17,.005,.018,'white');
 }
 return b.result();
}
const cache=new Map<string,ReturnType<MeshBuilder['result']>>();
const factories:Record<string,()=>ReturnType<MeshBuilder['result']>>={...Object.fromEntries(['country-road','road','avenue','highway'].map(id=>['district-preview-'+id,()=>roadSample(id)])),'landmark-market-square':earlyMarket,'landmark-water-tower':historicTower,'landmark-botanical-garden':earlyGarden,'landmark-observatory':panorama,'landmark-bus-exchange':busExchange,'landmark-quarry':quarry,'district-early-garden-tree':gardenTree,'district-early-construction':civicConstruction,'waterfront-pier':leisure,'ferry-terminal':passenger,'metro-power':power,'metro-site-power':power,'district-shore-leisure-link':()=>gangway(true),'district-shore-service-link':()=>gangway(false),'district-shore-leisure-head':()=>head(true),'district-shore-service-head':()=>head(false),'district-concrete-pad':slab,'district-bridge-pier':bridgePier,'district-bridge-marker':bridgeMarker,'landmark-hydro-plant':hydroPlant,'landmark-freight-hub':()=>freightHubModel(2),'district-hub-yard':()=>freightHubModel(0),'district-hub-frame':()=>freightHubModel(1),'district-dam-foundation':()=>damWall(0),'district-dam-wall':()=>damWall(1),'district-dam-spillway':()=>damWall(1,true),'district-dam-complete':()=>damWall(2),'district-dam-spillway-complete':()=>damWall(2,true),'district-dam-abutment':()=>damWall(2,false,true),'district-dam-preview':damPreview,'district-bridge-build-deck':bridgeBuildDeck,'district-bridge-preview':()=>bridgeArch(12,true),...Object.fromEntries(Array.from({length:21},(_,i)=>[ 'district-bridge-arch-'+(i+4),()=>bridgeArch(i+4)]))};
export const originalModelIds=Object.keys(factories);
export function originalModel(id:string){const factory=factories[id];if(!factory)return undefined;let result=cache.get(id);if(!result){result=factory();cache.set(id,result);}return result;}
