import {antiquityArt} from './antiquityArt';
import type {Piece} from './protocol';
import {pieceFiles,refinement,restoration} from './protocol';

export const WIDTH = 1672;
export const HEIGHT = 941;
export type View = 'front'|'bench';
export type Tool = 'inspect'|'brush'|'cloth';
export type Point = {x:number; y:number};
export type Placement = {u:number; v:number};
export type Prop = {
  id:string; file:string; cm:number; heightCm:number; size:[number,number]; anchor:[number,number];
  placement:Placement; tool?:Tool; piece?:Piece; fixed?:{x:number;y:number;width:number};
};
export type Drag = {prop:Prop; start:Point; point:Point; moved:boolean; lift?:number; blocked?:boolean};
export const propFile = (name:string) => 'props/' + name + '.png';
export const detailFile=(piece:Piece)=>piece.kind>=6?antiquityArt(piece).file:restoration('restoration/'+pieceFiles[piece.kind]+'.png');
export const pieceFile = (piece:Piece) => piece.kind>=6?antiquityArt(piece).file:(piece.kind===0 ? propFile : (name:string)=>refinement(propFile(name)))(pieceFiles[piece.kind]);
const prop = (id:string, name:string, cm:number, heightCm:number, size:[number,number], anchor:[number,number],
  u:number,v:number, tool?:Tool):Prop =>
  ({id,file:refinement(propFile(name)),cm,heightCm,size,anchor,placement:{u,v},tool});

// Reference pixels follow the painted front and back edges of the bench.
export function surface({u,v}:Placement):Point {
  const depth = v/1000;
  const left = Math.max(0,145-212*depth);
  const right = Math.min(1671,1521+205*depth);
  return {x:left+(right-left)*u/1000,y:632+175*depth};
}

export function toPlacement(point:Point):Placement {
  const v = (point.y-632)/175;
  const left = Math.max(0,145-212*v);
  const right = Math.min(1671,1521+205*v);
  return {u:Math.round((point.x-left)/(right-left)*1000),v:Math.round(v*1000)};
}

export function canPlace({u,v}:Placement) {
  return u>=0 && u<=1000 && v>=0 && v<=1000;
}

export function geometry(object:Prop, placement=object.placement) {
  if(object.fixed)return {...object.fixed,height:object.fixed.width*object.size[1]/object.size[0]};
  const foot = surface(placement);
  const width = object.cm*(4.9+2.1*Math.max(0,Math.min(1,placement.v/1000)));
  return {...foot,width,height:width*object.size[1]/object.size[0]};
}

export const tools = {
  inspect:prop('inspect','magnifier',17,2.8,[405,315],[.48,.78],742,735,'inspect'),
  brush:prop('brush','cleaning_brush',12,3,[433,305],[.48,.82],282,535,'brush'),
  cloth:prop('cloth','polish_cloth',14,3,[448,358],[.49,.88],410,860,'cloth'),
};
export const ledger = prop('ledger','ledger_closed',23,5,[461,412],[.50,.87],130,740);
export const quill = prop('quill','ink_and_quill',19,9,[444,386],[.43,.73],204,290);
export const candle = prop('candle','candle_unlit',14,14,[415,352],[.48,.90],906,510);
export const wax = {...prop('wax','wax_blank',8,1,[443,442],[.51,.76],646,465),file:propFile('wax_blank')};

const items = [
  [9,7,[385,449],[.53,.77]], [2.4,1.8,[293,172],[.52,.83]], [7,3,[384,364],[.45,.80]],
  [17,12,[428,366],[.50,.87]], [22,4,[475,353],[.50,.85]], [8,15,[256,426],[.49,.93]],
] satisfies [number,number,[number,number],[number,number]][];
const antiquityDimensions=[[11,6],[16,23],[13,3],[15,3],[20,14],[17,14],[9,15],[8,3],[16,6],[12,12]];
// Feet on the specific table zones, middle shelf and open lower cubby.
const equipment=[{x:1120,y:683,width:77},{x:1015,y:414,width:68},{x:1352,y:668,width:74},
  {x:527,y:733,width:110},{x:1090,y:551,width:125}];
const tray:Placement[] = [
  {u:480,v:530},{u:340,v:340},{u:557,v:250},{u:675,v:190},{u:795,v:350},{u:540,v:895},{u:617,v:810},{u:851,v:665},
];

export function tablePiece(piece:Piece,index:number):Prop {
  const [cm,heightCm,size,anchor] = piece.kind<6?items[piece.kind]:[
    ...antiquityDimensions[piece.kind-6],antiquityArt(piece).size,[.5,.97],
  ] as [number,number,[number,number],[number,number]];
  const placement = piece.benchU===null || piece.benchV===null ? tray[index] : {u:piece.benchU,v:piece.benchV};
  return {id:'piece-'+piece.id,file:pieceFile(piece),piece,cm,heightCm,size,anchor,placement,fixed:piece.equipped?equipment[piece.kind-6]:undefined};
}

export const isNear = (a:Point,b:Point,dx:number,dy:number) => Math.abs(a.x-b.x)<=dx && Math.abs(a.y-b.y)<=dy;

export const doorShape=[922,303,929,258,947,211,978,170,1016,137,1062,121,1103,130,1140,150,
  1175,183,1202,228,1216,276,1220,603,923,603] as const;

export function candleBlocks(prop:Prop,from:Point,to:Point) {
  const lamp=geometry(candle),size=geometry(prop);
  const rx=lamp.width*.46+size.width*.37;
  const ry=15+size.width*.12;
  const a={x:(from.x-lamp.x)/rx,y:(from.y-lamp.y)/ry};
  const b={x:(to.x-lamp.x)/rx,y:(to.y-lamp.y)/ry};
  const dx=b.x-a.x,dy=b.y-a.y;
  const norm=dx*dx+dy*dy;
  const start=a.x*a.x+a.y*a.y;
  const end=b.x*b.x+b.y*b.y;
  if(start<1)return end<start;
  const distance=norm?Math.max(0,Math.min(1,-(a.x*dx+a.y*dy)/norm)):0;
  return (a.x+dx*distance)**2+(a.y+dy*distance)**2<1;
}

// Corners on the visible front counter, before its front lip.
export const counterCorners = [{x:113,y:611},{x:1540,y:611},{x:1670,y:910},{x:2,y:910}] as const;

export function counterPoint(u:number,v:number):Point {
  const [a,b,c,d]=counterCorners;
  // A straight tabletop in perspective has a reciprocal depth scale.
  const near=(b.x-a.x)/(c.x-d.x);
  const t=v*near/(1-v+v*near);
  return {x:a.x+(d.x-a.x)*t+(b.x-a.x+((c.x-d.x)-(b.x-a.x))*t)*u,y:a.y+(d.y-a.y)*t};
}

const marketSlots:Placement[]=[{u:286,v:522},{u:744,v:522},{u:345,v:911},{u:795,v:911}];

export function marketPiece(piece:Piece,index:number) {
  const prop=tablePiece(piece,index);
  const {u,v}=marketSlots[index];
  const foot=counterPoint(u/1000,v/1000);
  const desired=Math.max(33,prop.cm*(6+2.4*v/1000));
  const aspect=prop.size[1]/prop.size[0];
  const width=Math.min(desired,(v<600?89:102)/aspect);
  return {...prop,...foot,placement:{u,v},width,height:width*aspect};
}
