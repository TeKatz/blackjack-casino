import type {Piece} from './protocol';
import {pieceFiles} from './protocol';

export const WIDTH = 1672;
export const HEIGHT = 941;
export type View = 'front'|'bench';
export type Tool = 'inspect'|'brush'|'cloth';
export type Point = {x:number; y:number};
export type Prop = Point & {id:string; file:string; width:number; height:number; tool?:Tool; piece?:Piece};
export type Drag = {prop:Prop; start:Point; point:Point; moved:boolean};
export const propFile = (name:string) => 'props/' + name + '.png';
export const pieceFile = (piece:Piece) => propFile(pieceFiles[piece.kind]);
export const workCenter = {x:852, y:711};
export const waxCenter = {x:1016, y:755};
export const tools = {
  inspect:{id:'inspect', file:propFile('magnifier'), x:1161, y:718, width:127, height:130, tool:'inspect'},
  brush:{id:'brush', file:propFile('cleaning_brush'), x:565, y:723, width:101, height:99, tool:'brush'},
  cloth:{id:'cloth', file:propFile('polish_cloth'), x:661, y:755, width:113, height:94, tool:'cloth'},
} as const satisfies Record<Tool,Prop>;
export const ledger = {id:'ledger', file:propFile('ledger_closed'), x:255, y:715, width:134, height:164};
export const quill = {id:'quill', file:propFile('ink_and_quill'), x:405, y:679, width:106, height:98};
export const wax = {id:'wax', file:propFile('wax_blank'), ...waxCenter, width:86, height:86};
export const shelf = (piece:Piece, index:number):Prop =>
  ({id:'piece-'+piece.id, file:pieceFile(piece), x:211+155*index, y:510, width:94, height:88, piece});
export const workPiece = (piece:Piece):Prop =>
  ({id:'work-'+piece.id, file:pieceFile(piece), ...workCenter, width:173, height:145, piece});
export const isNear = (a:Point, b:Point, dx:number, dy:number) =>
  Math.abs(a.x-b.x) <= dx && Math.abs(a.y-b.y) <= dy;
