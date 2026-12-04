// Original town exterior art. All dimensions are logical pixels; anchors are bottom-left.
// Each design is independently editable through the existing Asset Lab.
type Design={w:number;h:number;wall:string;shade:string;roof:string;roofLight:string;roofDark:string;trim:string;style:'gable'|'hip'|'timber'|'shop'|'manor'|'stone';windows:number;door:number};
export const townDesigns:Record<string,Design>={
 'prop-building-rose':{w:64,h:64,wall:'#d9af95',shade:'#b68677',roof:'#a55e59',roofLight:'#c47d70',roofDark:'#724047',trim:'#f1d8b0',style:'gable',windows:2,door:32},
 'prop-building-timber':{w:64,h:80,wall:'#e4c695',shade:'#b99a72',roof:'#6b5043',roofLight:'#876750',roofDark:'#48372f',trim:'#795239',style:'timber',windows:3,door:32},
 'prop-building-slate':{w:48,h:64,wall:'#bfc9bf',shade:'#8d9f9b',roof:'#526879',roofLight:'#788c98',roofDark:'#384c59',trim:'#e2dbc0',style:'gable',windows:2,door:24},
 'prop-building-manor':{w:96,h:80,wall:'#dacbab',shade:'#b0a48b',roof:'#505d77',roofLight:'#74819a',roofDark:'#394457',trim:'#eee0bf',style:'manor',windows:4,door:48},
 'prop-building-workshop':{w:80,h:64,wall:'#bd9a70',shade:'#947456',roof:'#886044',roofLight:'#aa8057',roofDark:'#63452f',trim:'#5a4739',style:'shop',windows:2,door:40},
 'prop-building-stone':{w:48,h:48,wall:'#a7aaa0',shade:'#818d89',roof:'#667c65',roofLight:'#8a9b79',roofDark:'#455746',trim:'#d8d2b7',style:'stone',windows:1,door:24},
 'prop-building-inn':{w:80,h:80,wall:'#d9bd87',shade:'#ad9166',roof:'#904d42',roofLight:'#b16c51',roofDark:'#613b34',trim:'#60452f',style:'timber',windows:4,door:40},
 'prop-building-riverhouse':{w:80,h:64,wall:'#9ebbb4',shade:'#73938c',roof:'#476c70',roofLight:'#669094',roofDark:'#354f52',trim:'#e0d9b8',style:'hip',windows:3,door:40},
 'prop-building-garden':{w:64,h:64,wall:'#c7d09f',shade:'#9ca77f',roof:'#817c4b',roofLight:'#a3a06a',roofDark:'#5e603d',trim:'#f0dfb5',style:'hip',windows:2,door:32}
};
export function townDesign(id:string):Design|undefined{return townDesigns[id];}
type Ctx=CanvasRenderingContext2D;
const rect=(c:Ctx,x:number,y:number,w:number,h:number,color:string)=>{if(w<=0||h<=0)return;c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
export function drawTownBuilding(c:Ctx,d:Design,x:number,y:number){
 const {w,h,wall,shade,roof,roofLight,roofDark,trim,style,windows,door}=d,top=y-h+4;
 c.save();c.translate(x,top);
 const bottom=h-4,base=h-9,roofH=style==='hip'?21:style==='manor'?30:style==='shop'?23:Math.floor(h*.43);
 const tall=style==='timber'||style==='manor';
 rect(c,2,base-1,w-2,7,'#35442e66');rect(c,4,roofH-2,w-8,base-roofH+2,'#483b34');
 rect(c,6,roofH,w-12,base-roofH-2,wall);
 rect(c,w-11,roofH,5,base-roofH-2,shade);rect(c,6,base-5,w-12,5,shade);
 rect(c,4,base-2,w-8,3,'#635b4b');rect(c,6,base-2,w-12,1,'#b7b299');
 // Brick and plaster texture, not a scaled common house.
 for(let yy=roofH+4;yy<base-4;yy+=5)for(let xx=8+(yy%2)*4;xx<w-9;xx+=12)rect(c,xx,yy,style==='stone'?8:3,1,shade);
 if(style==='stone')for(let yy=roofH+4;yy<base-4;yy+=5)for(let xx=7+(yy%2)*4;xx<w-8;xx+=9)rect(c,xx,yy,1,4,shade);
 if(style==='timber'){rect(c,7,roofH,3,base-roofH-2,trim);rect(c,w-10,roofH,3,base-roofH-2,trim);rect(c,7,roofH+12,w-14,3,trim);rect(c,Math.floor(w/2)-1,roofH,3,base-roofH-2,trim);}
 // Roof silhouette and individually stepped shingle rows.
 for(let yy=2;yy<roofH+5;yy++){
  const inset=style==='shop'?Math.max(1,9-Math.floor(yy/2)):style==='hip'?Math.max(1,12-Math.floor(yy*.65)):style==='manor'?Math.max(1,17-Math.floor(yy*.7)):Math.max(1,Math.floor((roofH-yy)*(w*.39)/roofH));
  rect(c,inset,yy,w-2*inset,1,yy<4?roofDark:yy%6===0?roofDark:yy%6===1?roofLight:roof);
  if(yy%6===3)for(let xx=inset+5+(Math.floor(yy/6)%2)*4;xx<w-inset-2;xx+=10)rect(c,xx,yy,1,2,roofDark);
 }
 rect(c,1,roofH+3,w-2,3,roofDark);rect(c,2,roofH+3,w-4,1,roofLight);
 const chimney=style==='stone'?w-14:w-20;
 rect(c,chimney,5,7,13,shade);rect(c,chimney,5,7,2,trim);rect(c,chimney+5,7,2,11,'#746354');rect(c,chimney-1,4,9,3,'#77695b');
 const window=(xx:number,yy:number,ww=10,hh=12)=>{
  rect(c,xx-2,yy-2,ww+4,hh+4,trim);rect(c,xx-1,yy-1,ww+2,hh+2,'#594b3d');rect(c,xx,yy,ww,hh,'#90a9a2');
  rect(c,xx+1,yy+1,ww-2,3,'#d7c78c');rect(c,xx+Math.floor(ww/2),yy,1,hh,'#594b3d');rect(c,xx,yy+Math.floor(hh/2),ww,1,'#594b3d');rect(c,xx-2,yy+hh+1,ww+4,2,trim);
 };
 const wy=roofH+8,doorH=Math.min(19,base-wy+1),doorY=base-doorH;
 const positions=windows===1?[8]:windows===2?[9,w-19]:windows===3?[8,w-31,w-16]:[9,24,w-34,w-19];
 for(const xx of positions){if(Math.abs(xx+5-door)<12&&!tall)continue;window(xx,wy,style==='shop'?12:9,Math.min(11,base-wy-4));}
 if(tall){for(const xx of [10,w-20])window(xx,base-17,9,11);}
 if(style==='manor'){rect(c,door-13,roofH-5,26,6,trim);rect(c,door-11,roofH-7,22,3,roofDark);window(door-4,roofH-16,8,9);}
 rect(c,door-7,doorY-2,14,doorH+2,trim);rect(c,door-5,doorY,10,doorH,'#604633');rect(c,door-4,doorY+1,8,doorH-2,'#876343');rect(c,door-3,doorY+2,6,Math.max(3,doorH/3),'#ab895d');rect(c,door+3,base-7,1,2,'#efca78');
 rect(c,door-9,base,18,3,'#a39c85');rect(c,door-11,base+3,22,2,'#c7bca0');
 if(style==='shop'){rect(c,door-18,wy-3,36,5,'#634934');rect(c,door-16,wy-2,32,3,'#d9b581');for(let j=0;j<6;j++)rect(c,door-14+j*5,wy-1,3,1,'#8e6241');}
 if(style==='timber'&&w===80){rect(c,door-14,roofH+3,28,5,'#785138');rect(c,door-12,roofH+4,24,3,'#e2c283');}
 if(style==='hip'||style==='gable'){for(const xx of [8,w-16]){rect(c,xx,base-4,8,4,'#80583d');rect(c,xx+1,base-7,6,3,'#587a4a');rect(c,xx+2,base-8,2,2,style==='gable'?'#d78583':'#e4d18c');}}
 c.restore();
}
export function drawTownDecor(c:Ctx,id:string,x:number,y:number):boolean{
 const a=x-8,b=y-16;
 if(id==='prop-town-flowers'){rect(c,a+1,b+7,14,8,'#78543c');rect(c,a+2,b+8,12,6,'#a57d50');for(let j=0;j<4;j++){rect(c,a+3+j*3,b+6+(j%2)*2,2,6,'#527349');rect(c,a+2+j*3,b+4+(j%2)*2,4,3,['#e2ba80','#bf7f82','#ead9a5','#d391a6'][j]);}return true;}
 if(id==='prop-town-hedge'){rect(c,a+1,b+9,14,6,'#3f5d37');rect(c,a+2,b+5,12,8,'#527b45');rect(c,a+4,b+3,8,4,'#719653');rect(c,a+3,b+7,3,2,'#88a964');rect(c,a+10,b+6,3,2,'#719653');return true;}
 return false;
}
export function drawBridgeTile(c:Ctx,id:string,x:number,y:number){
 const wood=id==='terrain-bridge-wood';
 rect(c,x,y,16,16,wood?'#ae8050':'#a9aca1');
 if(wood){for(let j=0;j<4;j++){rect(c,x,y+j*4,16,1,'#6c4d36');rect(c,x+1,y+j*4+1,14,1,'#c69a62');rect(c,x+2,y+j*4+2,1,1,'#73543a');rect(c,x+13,y+j*4+2,1,1,'#73543a');}}
 else {for(let j=0;j<4;j++){rect(c,x,y+j*4,16,1,'#777e78');for(let i=0;i<2;i++){const xx=x+i*8+(j%2)*4;rect(c,xx,y+j*4+1,1,3,'#858d85');rect(c,xx+1,y+j*4+1,Math.min(5,x+16-xx-1),1,'#c5c6b8');}}}
}
export function bridgeEdge(c:Ctx,id:string,x:number,y:number,north:boolean,south:boolean){
 const wood=id==='terrain-bridge-wood',dark=wood?'#62452f':'#69736d',mid=wood?'#946c47':'#919a90',light=wood?'#caa06b':'#c3c6b9';
 for(const offset of [north?0:-100,south?13:-100])if(offset>=0){rect(c,x,y+offset,16,3,dark);rect(c,x,y+offset,16,1,light);rect(c,x+1,y+offset,3,3,mid);rect(c,x+12,y+offset,3,3,mid);}
}

/** Retain the original 80x80 asset slots and anchors for local overrides. */
export function drawLegacyTownBuilding(c:Ctx,id:string,x:number,y:number):boolean{
 if(id==='prop-building-shop'){
  drawTownBuilding(c,{w:72,h:80,wall:'#d7bb8b',shade:'#b99a73',roof:'#7b5d46',roofLight:'#ab8359',roofDark:'#584332',trim:'#785940',style:'shop',windows:2,door:38},x-6,y+6);return true;
 }
 if(id==='prop-building-cottage'){
  drawTownBuilding(c,{w:72,h:80,wall:'#d1c5a9',shade:'#a69b83',roof:'#7d7860',roofLight:'#a3a087',roofDark:'#575642',trim:'#ede0ba',style:'gable',windows:2,door:38},x-6,y+6);return true;
 }
 return false;
}
