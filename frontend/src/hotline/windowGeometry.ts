export type WindowRect={x:number;y:number;width:number;height:number};
export type Workspace={width:number;height:number};
export const resizeEdges=['n','s','e','w','ne','nw','se','sw'] as const;
export type ResizeEdge=typeof resizeEdges[number];
const clamp=(v:number,lo:number,hi:number)=>Math.min(Math.max(v,lo),Math.max(lo,hi));
export function windowSize(id:string){return id==='evidence'?{width:780,height:680}:['mail','paint','phone','catalog','cases','news','archive','investigation','persons','vehicles'].includes(id)?{width:780,height:520}:(id==='setup'||id==='archiveSetup')?{width:540,height:390}:id==='calculator'?{width:300,height:350}:{width:560,height:350};}
function minimum(id:string,b:Workspace){const size=id==='calculator'?{width:245,height:315}:id==='mail'?{width:440,height:310}:id==='paint'?{width:350,height:300}:id==='phone'?{width:490,height:390}:id==='evidence'?{width:460,height:560}:['catalog','cases','news','archive','investigation','persons','vehicles'].includes(id)?{width:460,height:320}:(id==='setup'||id==='archiveSetup')?{width:380,height:300}:{width:260,height:180};return {width:Math.min(size.width,b.width),height:Math.min(size.height,b.height)};}
export function fitWindow(r:WindowRect,b:Workspace,id:string):WindowRect{
 const m=minimum(id,b),width=clamp(r.width,m.width,b.width),height=clamp(r.height,m.height,b.height);
 return {x:clamp(r.x,0,b.width-width),y:clamp(r.y,0,b.height-height),width,height};
}
export function moveWindow(r:WindowRect,dx:number,dy:number,b:Workspace,id:string):WindowRect{return fitWindow({...r,x:r.x+dx,y:r.y+dy},b,id);}
export function resizeWindow(rect:WindowRect,edge:ResizeEdge,dx:number,dy:number,b:Workspace,id:string):WindowRect{
 const r=fitWindow(rect,b,id),m=minimum(id,b);
 let left=r.x,right=r.x+r.width,top=r.y,bottom=r.y+r.height;
 if(edge.includes('w'))left=clamp(left+dx,0,right-m.width);
 if(edge.includes('e'))right=clamp(right+dx,left+m.width,b.width);
 if(edge.includes('n'))top=clamp(top+dy,0,bottom-m.height);
 if(edge.includes('s'))bottom=clamp(bottom+dy,top+m.height,b.height);
 return {x:left,y:top,width:right-left,height:bottom-top};
}
