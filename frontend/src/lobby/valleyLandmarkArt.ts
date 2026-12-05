// Original pixel-art landmarks. Coordinates are relative to the shared bottom-centre anchor.
type Rect={x:number;y:number;w:number;h:number};
type Design={w:number;h:number;collision:Rect[]};
const d=(w:number,h:number,collision:Rect[]=[]):Design=>({w,h,collision});
const foot=(x:number,y:number,w:number,h:number):Rect=>({x,y,w,h});
export const landmarkArt:Record<string,Design>={
 'prop-poi-fountain':d(32,32,[foot(2,17,28,12)]),
 'prop-poi-board':d(24,28,[foot(3,22,18,5)]),
 'prop-poi-planter':d(24,16,[foot(2,9,20,6)]),
 'prop-poi-picnic':d(32,24,[foot(2,13,28,10)]),
 'prop-poi-reeds':d(16,24),
 'prop-poi-crates':d(24,24,[foot(2,12,20,11)]),
 'prop-poi-anvil':d(24,24,[foot(5,15,14,8)]),
 'prop-poi-shrine':d(32,40,[foot(4,26,24,12)]),
 'prop-poi-mushrooms':d(16,16),
 'prop-poi-dock':d(16,16),
 'prop-poi-boat':d(32,24,[foot(3,14,26,7)]),
 'prop-poi-camp':d(32,32,[foot(5,19,22,11)]),
 'prop-poi-rocks':d(32,24,[foot(3,15,26,8)]),
 'prop-poi-well':d(24,32,[foot(3,17,18,14)]),
 'prop-poi-beehive':d(16,24,[foot(3,14,10,9)]),
 'prop-poi-flowerbed':d(24,16),
 'prop-poi-appletree':d(32,40,[foot(14,32,5,7)]),
 'prop-poi-standingstone':d(20,32,[foot(5,24,10,7)]),
 'prop-poi-hearth':d(32,32,[foot(3,17,26,14)]),
 'prop-poi-workbench':d(32,24,[foot(2,14,28,9)])
};
type C=CanvasRenderingContext2D;
const box=(c:C,x:number,y:number,w:number,h:number,col:string)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
export function drawLandmark(c:C,id:string,x:number,y:number):boolean{
 const a=landmarkArt[id];if(!a)return false;
 c.save();c.translate(Math.round(x-a.w/2),Math.round(y-a.h));
 const b=(x:number,y:number,w:number,h:number,col:string)=>box(c,x,y,w,h,col);
 const stone='#777e74',light='#b8bca9',dark='#4c5753',wood='#956c47',shade='#5e4635',gold='#e6c17d';
 const plank=(x:number,y:number,w:number,h:number)=>{b(x,y,w,h,shade);b(x+1,y+1,w-2,h-2,wood);b(x+2,y+2,w-4,2,'#c29a66');};
 const rock=(x:number,y:number,w:number,h:number)=>{b(x+2,y,w-4,h,dark);b(x,y+3,w,h-4,dark);b(x+2,y+2,w-5,h-5,stone);b(x+4,y+2,w-8,3,light);};
 const flower=(x:number,y:number,col:string)=>{b(x+1,y+3,1,6,'#527549');b(x,y,4,3,col);b(x+1,y+1,2,1,'#f3d9a1');};
 switch(id){
 case 'prop-poi-fountain':
  b(3,22,26,8,'#465a44');b(1,16,30,10,dark);b(3,13,26,13,stone);b(5,12,22,10,light);b(6,14,20,7,'#4e8d92');b(7,15,17,1,'#9bc7b9');b(13,7,6,12,stone);b(14,5,4,3,light);b(8,7,16,3,light);b(10,8,1,6,'#9bd4cb');b(22,8,1,6,'#9bd4cb');b(9,18,3,1,'#b3d9ca');b(20,19,3,1,'#b3d9ca');break;
 case 'prop-poi-board':
  b(4,6,3,21,shade);b(17,6,3,21,shade);plank(1,4,22,17);b(0,2,24,3,'#76503a');b(3,7,8,9,'#e4d4a9');b(13,8,7,7,'#d7c18d');b(4,9,5,1,wood);b(4,12,5,1,wood);b(14,10,4,1,wood);break;
 case 'prop-poi-planter':case 'prop-poi-flowerbed':
  if(id.endsWith('planter'))plank(1,7,22,9);else b(1,9,22,6,'#8e7350');
  for(let i=0;i<5;i++)flower(2+i*4,2+(i%2)*2,['#d18b9d','#e2c47f','#bdc8e7','#f0d7b1','#c77971'][i]);break;
 case 'prop-poi-picnic':
  b(3,13,3,10,shade);b(26,13,3,10,shade);plank(1,10,30,7);plank(4,4,24,9);plank(2,18,28,4);b(12,5,8,5,'#b86d5f');b(14,5,1,5,'#ead2a2');b(18,5,1,5,'#ead2a2');break;
 case 'prop-poi-reeds':
  for(let i=0;i<6;i++){const x=2+i*2,h=9+(i*5)%11;b(x,23-h,1,h,i%2?'#7b974d':'#4c7249');if(i%2===0)b(x-1,21-h,3,4,'#886544');}break;
 case 'prop-poi-crates':
  plank(1,10,14,13);plank(9,2,14,15);b(11,5,10,1,shade);b(11,9,10,1,shade);b(3,15,10,1,shade);b(3,19,10,1,shade);break;
 case 'prop-poi-anvil':
  plank(5,16,14,7);b(9,12,6,5,dark);b(2,6,20,5,dark);b(4,5,16,2,light);b(8,10,10,3,stone);b(19,7,5,2,stone);break;
 case 'prop-poi-shrine':
  rock(2,29,28,10);rock(5,23,22,9);b(7,9,18,17,dark);b(9,7,14,18,stone);b(11,8,10,2,light);b(5,5,22,5,dark);b(9,3,14,3,light);b(13,13,6,9,'#414943');b(14,16,4,4,gold);b(4,27,3,3,'#82a062');b(24,25,4,4,'#82a062');break;
 case 'prop-poi-mushrooms':
  b(4,7,3,7,'#e1ceb0');b(10,10,2,5,'#d4ba91');b(1,5,9,4,'#af6555');b(3,3,5,3,'#d1836a');b(8,8,7,3,'#b98a5b');b(4,5,2,1,'#efcfaa');break;
 case 'prop-poi-dock':
  b(0,1,16,2,shade);b(0,13,16,2,shade);b(1,0,3,4,wood);b(12,0,3,4,wood);b(1,12,3,4,wood);b(12,12,3,4,wood);break;
 case 'prop-poi-boat':
  b(3,11,26,9,shade);b(1,9,30,5,shade);b(4,8,24,10,wood);b(6,10,20,6,'#735e49');b(6,10,2,7,'#c7a46d');b(15,9,2,9,'#c7a46d');b(24,9,2,7,'#c7a46d');b(17,3,2,12,'#bb9666');b(15,1,5,4,'#d1b386');break;
 case 'prop-poi-camp':
  for(let row=0;row<20;row++){const inset=Math.floor((19-row)*.6);b(2+inset,6+row,28-inset*2,1,row%3===0?'#d7b17c':'#b98d61');}b(1,26,30,3,shade);b(12,17,8,11,'#5e4d40');b(14,17,4,10,'#89705a');b(16,7,1,9,'#ebc98e');break;
 case 'prop-poi-rocks':
  rock(1,10,15,13);rock(13,5,18,17);b(17,11,4,2,'#87a36b');b(5,15,4,2,'#87a36b');break;
 case 'prop-poi-well':
  rock(2,17,20,14);b(4,15,16,6,dark);b(7,16,10,3,'#4e8d92');b(4,5,3,16,shade);b(17,5,3,16,shade);b(1,3,22,5,'#9a6950');b(4,1,16,3,'#c28b64');b(11,9,2,8,wood);break;
 case 'prop-poi-beehive':
  plank(3,15,10,8);for(let i=0;i<4;i++){b(2,5+i*3,12,3,i%2?'#bd9858':'#d6b46b');b(3,5+i*3,10,1,gold);}b(1,3,14,3,shade);b(6,15,4,2,dark);break;
 case 'prop-poi-appletree':
  b(13,19,6,20,shade);b(14,23,2,15,wood);
  b(7,3,18,25,'#385d3c');b(2,9,28,17,'#385d3c');b(5,7,24,17,'#5d884a');b(9,4,14,19,'#729d55');b(8,8,10,4,'#8cab63');
  for(const [xx,yy] of [[5,13],[15,7],[22,15],[12,21],[25,10]]){b(xx,yy,4,4,'#b05a4a');b(xx,yy,2,1,'#e19869');}break;
 case 'prop-poi-standingstone':
  rock(3,10,14,22);b(6,4,8,13,stone);b(8,3,4,3,light);b(8,13,2,10,dark);b(11,16,3,2,light);b(4,25,4,3,'#86a06a');break;
 case 'prop-poi-hearth':
  rock(1,1,30,31);b(6,13,20,16,dark);b(9,16,14,11,'#412f29');b(10,23,12,3,wood);b(13,18,6,7,'#c46942');b(15,15,3,8,gold);b(3,27,26,3,light);b(0,10,32,3,light);break;
 case 'prop-poi-workbench':
  plank(2,7,28,10);b(4,17,3,7,shade);b(25,17,3,7,shade);b(5,19,22,2,wood);b(7,3,12,4,light);b(22,2,3,6,dark);b(20,2,7,2,stone);b(9,4,5,1,wood);break;
 }
 c.restore();return true;
}
export function drawLandmarkTerrain(c:C,id:string,x:number,y:number){
 const b=(dx:number,dy:number,w:number,h:number,col:string)=>box(c,x+dx,y+dy,w,h,col);
 if(id==='terrain-cobble'){
  b(0,0,16,16,'#969689');for(let row=0;row<4;row++){b(0,row*4,16,1,'#777e73');for(let i=0;i<2;i++){const dx=(i*8+(row%2)*4)%16;b(dx,row*4+1,1,3,'#7c8073');b(dx+1,row*4+1,Math.min(5,15-dx),1,'#bdb9a5');}}
 }else if(id==='terrain-meadow'){
  b(0,0,16,16,'#709554');b(2,3,2,1,'#8dae65');b(10,9,3,1,'#527c48');b(5,13,2,1,'#8dae65');b(4,6,1,3,'#4e7548');b(3,5,3,2,'#d7c68b');b(12,13,1,2,'#4e7548');b(11,12,3,1,'#c797b1');
 }else{
  b(0,0,16,16,'#c9b589');b(2,4,2,1,'#e2cc9c');b(9,10,3,1,'#b09a72');b(5,14,1,1,'#d9c59a');b(13,2,1,1,'#b5a078');
 }
}
