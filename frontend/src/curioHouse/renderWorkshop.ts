import {Container, Graphics, Sprite, Texture} from 'pixi.js';
import type {Piece} from './protocol';
import {patina} from './patina';
import {detailFile, propFile, tools} from './sceneLayout';
import type {WorkGesture} from './workshop';
import {route,routePoint} from './workMotion';

export type RestorationView={piece:Piece;gesture:WorkGesture|null};

function workshopBackdrop() {
  const canvas=document.createElement('canvas');
  canvas.width=794;
  canvas.height=705;
  const ctx=canvas.getContext('2d')!;
  const field=ctx.createRadialGradient(379,312,16,397,348,422);
  field.addColorStop(0,'rgba(89,65,46,0.98)');
  field.addColorStop(.47,'rgba(52,35,24,0.97)');
  field.addColorStop(.78,'rgba(28,20,15,0.92)');
  field.addColorStop(1,'rgba(15,10,8,0)');
  ctx.fillStyle=field;
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.save();
  ctx.translate(402,568);
  ctx.scale(139,21);
  const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
  shadow.addColorStop(0,'rgba(8,5,4,0.66)');
  shadow.addColorStop(1,'rgba(8,5,4,0)');
  ctx.fillStyle=shadow;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
  return Texture.from(canvas);
}

export function workshopLayer(parent:Container,texture:(file:string)=>Texture) {
  const room=new Container({visible:false});
  const backdrop=workshopBackdrop();
  const backing=new Sprite(backdrop);
  backing.position.set(436,125);
  const previous=new Sprite(),object=new Sprite(),tool=new Sprite(),wax=new Sprite(),reveal=new Graphics();
  for(const sprite of [previous,object,tool,wax])sprite.anchor.set(.5);
  previous.position.set(835,477);object.position.copyFrom(previous.position);
  room.addChild(backing,previous,reveal,object,wax,tool);
  parent.addChild(room);
  let signature='',currentId=0,start=0,changed=0,revealed=-1;
  let old:Texture|null=null,fresh:Texture|null=null;
  return {
    render(state:RestorationView|null,now:number,motion:boolean,width:number,height:number) {
      if(state) {
        if(!room.visible || !signature)start=now;
        room.visible=true;
        const {piece,gesture}=state;
        const key=[piece.id,piece.state,piece.wear,piece.condition].join(':');
        if(key!==signature) {
          const original=texture(detailFile(piece));
          old?.destroy(true);
          old=currentId===piece.id?fresh:null;
          if(currentId!==piece.id)fresh?.destroy(true);
          fresh=patina(original,piece,original.width);
          previous.texture=old??fresh??original;
          object.texture=fresh??original;
          const scale=Math.min(456/original.width,420/original.height);
          previous.width=object.width=original.width*scale;
          previous.height=object.height=original.height*scale;
          currentId=piece.id;signature=key;changed=now;revealed=-1;
        }
        const opening=Math.min(1,(now-start)/(motion?425:1));
        room.alpha=opening;
        room.position.set(0,(1-opening)**2*27*height/941);
        const age=gesture?now-gesture.key:Infinity;
        const action=gesture?.action;
        const path=action?route(piece.kind,action):null;
        const working=Boolean(motion && path && age>=0 && age<path.duration);
        const treatment=working && (action==='brush' || action==='cloth') && old && now-changed<path!.duration;
        previous.visible=Boolean(treatment);
        const mask=treatment?reveal:null;
        if(object.mask!==mask)object.mask=mask;
        reveal.visible=Boolean(treatment);
        tool.visible=working;
        wax.visible=working && action==='stamp';
        if(path && action && working){
          const p=Math.min(.999,age/path.duration);
          const {points}=path;
          const {x,y,angle,segment}=routePoint(points,p);
          const left=object.x-object.width/2,top=object.y-object.height/2;
          const localX=left+x*object.width,localY=top+y*object.height;
          if(treatment && Math.floor(p*120)!==revealed){
            revealed=Math.floor(p*120);
            const radius=path.width*object.width*(1+5*Math.max(0,(p-.76)/.24)**2);
            reveal.clear().moveTo(left+points[0][0]*object.width,top+points[0][1]*object.height);
            for(let i=1;i<=segment;i++)reveal.lineTo(left+points[i][0]*object.width,top+points[i][1]*object.height);
            reveal.lineTo(localX+.01,localY).stroke({width:radius*2,cap:'round',join:'round',color:0xffffff});
          }
          const origin=texture(action==='stamp'?propFile('seal_matrix'):tools[action].file);
          if(tool.texture!==origin)tool.texture=origin;
          const size=action==='inspect'?155:action==='stamp'?125:action==='brush'?139:155;
          tool.scale.set(size/origin.width);
          const stroke=action==='brush'?Math.sin(p*(piece.kind===1?10:7)*Math.PI)*8:action==='cloth'?Math.sin(p*6*Math.PI)*5:0;
          const turn=action==='stamp'?-.17:action==='inspect'?.23:Math.sin(angle)*.33;
          const stampY=object.y+object.height*.39+50;
          const stampX=object.x-object.width*.22;
          tool.position.set(action==='stamp'?stampX:localX+31,action==='stamp'?stampY-45-70*Math.abs(p-.55):localY-24+stroke);
          tool.rotation=turn+stroke*.018;
          tool.alpha=Math.min(1,p*9,(1-p)*7);
          if(wax.visible){
            const impression=texture(propFile(p>.53?'wax_stamped':'wax_blank'));
            if(wax.texture!==impression)wax.texture=impression;
            wax.scale.set(106/impression.width);
            wax.position.set(stampX,stampY+5);
            wax.alpha=Math.min(1,p*8,(1-p)*8);
          }
        }
      }else room.visible=false;
      room.scale.set(width/1672,height/941);
    },
    destroy(){old?.destroy(true);fresh?.destroy(true);backdrop.destroy(true);},
  };
}
