// Original modular farm decorations, at integer pixel resolution.
type Rect={x:number;y:number;w:number;h:number};
const d=(w:number,h:number,solid=false)=>({w,h,collision:solid?[{x:w/2-5,y:h-6,w:10,h:5}]:[] as Rect[]});
export const farmArt:Record<string,{w:number;h:number;collision:Rect[]}>={
 'prop-farm-barrel':d(16,18,true),'prop-farm-logstack':d(24,18,true),
 'prop-farm-toolrack':d(24,28,true),'prop-farm-sacks':d(24,20,true),
 'prop-farm-trough':d(24,16,true),'prop-farm-haybale':d(20,18,true),
 'prop-farm-fence-post':d(16,20,true),'prop-farm-scarecrow':d(24,32,true),
 'prop-farm-flowerpot':d(16,20,true),'prop-farm-bench':d(24,20,true),
 'prop-farm-stump':d(16,16,true),'prop-farm-bush':d(24,24,true),
 'prop-farm-stones':d(24,16,true),'prop-farm-birdhouse':d(16,32,true),
 'prop-farm-lantern':d(16,26,true),'prop-farm-grass':d(16,16),
 'prop-farm-wildflowers':d(16,16),'prop-farm-lilies':d(16,16)
};
export function drawFarmArt(c:CanvasRenderingContext2D,id:string,x:number,y:number):boolean{
 const a=farmArt[id];if(!a)return false;
 c.save();c.translate(Math.round(x-a.w/2),Math.round(y-a.h));
 const b=(x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const dark='#563e30',wood='#95683f',light='#c59a60',gold='#e3bf73',green='#4d7540',leaf='#83a758';
 const plank=(x:number,y:number,w:number,h:number)=>{b(x,y,w,h,dark);b(x+1,y+1,w-2,h-2,wood);b(x+2,y+2,w-4,2,light);};
 const flower=(x:number,y:number,col:string)=>{b(x+1,y+2,1,6,green);b(x,y,3,3,col);b(x+1,y+1,1,1,'#eed99e');};
 switch(id){
 case 'prop-farm-barrel':
  b(3,4,10,13,dark);b(2,6,12,9,dark);b(4,5,8,11,wood);b(5,5,2,11,light);b(3,2,10,4,dark);b(4,3,8,2,light);b(2,7,12,2,'#666960');b(2,13,12,2,'#666960');break;
 case 'prop-farm-logstack':
  for(let row=0;row<3;row++)for(let i=0;i<3;i++){const x=2+i*7,y=5+row*4;b(x,y,8,6,dark);b(x+1,y+1,5,4,wood);b(x+5,y+1,2,4,light);b(x+5,y+2,1,2,'#ad784d');}break;
 case 'prop-farm-toolrack':
  b(3,5,3,22,dark);b(18,5,3,22,dark);plank(1,4,22,5);plank(3,20,18,3);
  b(7,8,2,13,light);b(5,8,6,3,'#9baba7');b(15,9,2,12,light);b(12,8,7,2,'#7f9290');b(17,10,2,4,'#7f9290');break;
 case 'prop-farm-sacks':
  for(const [x,y] of [[2,6],[11,3],[9,9]]){b(x+1,y,8,3,dark);b(x,y+3,10,9,'#a8936b');b(x+1,y+2,8,9,'#c7b287');b(x+2,y+3,6,1,light);b(x+3,y+1,4,2,dark);b(x+7,y+6,2,4,'#9b835f');}break;
 case 'prop-farm-trough':
  plank(1,6,22,9);b(3,5,18,5,dark);b(4,6,16,3,'#548c91');b(5,6,11,1,'#a1c8b7');b(3,13,3,3,dark);b(18,13,3,3,dark);break;
 case 'prop-farm-haybale':
  b(2,6,16,11,'#88673d');b(3,4,14,12,'#c4a052');b(4,3,12,3,gold);for(let i=0;i<4;i++)b(4,7+i*2,12,1,i%2?gold:'#a98443');b(7,4,1,12,dark);b(13,4,1,12,dark);break;
 case 'prop-farm-fence-post':
  b(2,5,12,3,wood);b(2,11,12,3,wood);b(6,2,4,17,dark);b(7,3,2,15,light);b(5,1,6,2,light);break;
 case 'prop-farm-scarecrow':
  b(11,7,2,25,dark);b(3,13,18,3,wood);b(8,13,8,11,'#697d75');b(6,14,3,7,'#a9864e');b(15,14,3,7,'#a9864e');b(8,5,8,8,'#d4ac73');b(6,4,12,3,dark);b(8,1,8,3,gold);b(9,8,1,1,dark);b(14,8,1,1,dark);b(10,11,4,1,'#9c7047');break;
 case 'prop-farm-flowerpot':
  b(3,10,10,3,dark);b(4,13,8,6,'#a9664a');b(5,13,2,5,'#ce9264');flower(4,4,'#d68d95');flower(9,2,'#e1ba7d');break;
 case 'prop-farm-bench':
  plank(2,5,20,7);plank(1,12,22,5);b(3,16,3,4,dark);b(18,16,3,4,dark);b(3,8,2,5,wood);b(19,8,2,5,wood);break;
 case 'prop-farm-stump':
  b(3,7,10,8,dark);b(4,6,8,8,wood);b(2,5,12,3,dark);b(3,3,10,4,light);b(5,4,6,2,'#a57845');b(6,4,3,1,gold);b(2,13,3,2,wood);b(11,13,3,2,wood);break;
 case 'prop-farm-bush':
  b(3,10,18,12,'#3b5c3a');b(1,13,22,8,'#3b5c3a');b(4,8,16,12,green);b(7,6,10,10,leaf);b(5,10,5,4,leaf);b(14,13,5,3,'#6d964e');b(8,15,2,2,'#bf7b73');b(17,11,2,2,'#bf7b73');break;
 case 'prop-farm-stones':
  for(const [x,y,w] of [[2,8,8],[10,5,10],[16,10,6]]){b(x,y+2,w,5,'#53605a');b(x+1,y,w-2,6,'#8e9b90');b(x+2,y+1,w-4,2,'#c0c6b1');}break;
 case 'prop-farm-birdhouse':
  b(7,12,3,20,dark);b(8,12,1,18,light);plank(3,5,11,11);b(2,4,13,3,'#8a5942');b(4,2,9,3,'#b67c56');b(7,9,4,4,dark);b(6,13,6,1,light);break;
 case 'prop-farm-lantern':
  b(7,3,3,23,dark);b(8,5,1,20,wood);b(3,5,10,3,dark);b(3,8,10,9,'#604832');b(4,9,8,7,gold);b(7,9,1,7,wood);b(4,10,2,3,'#fff0b0');b(2,17,12,2,dark);break;
 case 'prop-farm-grass':
  for(let i=0;i<6;i++){const x=2+i*2,h=3+(i*3)%6;b(x,14-h,1,h,i%2?green:leaf);b(x-1,15-h,1,2,green);}break;
 case 'prop-farm-wildflowers':
  flower(2,6,'#e5c785');flower(7,3,'#d499ad');flower(11,7,'#e9dfc2');break;
 case 'prop-farm-lilies':
  b(2,9,7,4,'#658f60');b(3,8,5,2,'#89b077');b(5,9,1,2,'#4e8d92');b(10,4,5,3,'#6fa373');b(11,3,3,2,'#dfa7a7');b(12,3,1,1,gold);break;
 }
 c.restore();return true;
}
