import {Container, Graphics, Sprite, Texture} from 'pixi.js';
import type {Piece} from './protocol';
import {patina} from './patina';
import {detailFile, propFile, tools} from './sceneLayout';
import type {WorkGesture} from './workshop';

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
  const previous=new Sprite(), object=new Sprite(),tool=new Sprite(), reveal=new Graphics();
  object.mask=reveal;
  for(const sprite of [previous,object,tool])sprite.anchor.set(.5);
  previous.position.set(835,477);object.position.copyFrom(previous.position);
  room.addChild(backing,previous,reveal,object,tool);
  parent.addChild(room);
  let signature='',currentId=0,start=0,changed=0;
  let old:Texture|null=null,fresh:Texture|null=null;
  return {
    render(state:RestorationView|null,now:number,motion:boolean,width:number,height:number) {
      if(state) {
        if(!room.visible || !signature)start=now;
        room.visible=true;
        const {piece,gesture}=state;
        const key=[piece.id,piece.wear,piece.condition].join(':');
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
          currentId=piece.id;signature=key;changed=now;
        }
        const opening=Math.min(1,(now-start)/(motion?425:1));
        room.alpha=opening;
        room.position.set(0,(1-opening)**2*27*height/941);
        const age=gesture ? now-gesture.key:Infinity;
        const action=gesture?.action;
        const working=motion && age>=0 && age<800;
        const progress=Math.min(1,(now-changed)/(motion && old && working?510:1));
        previous.visible=progress<1 && Boolean(old);
        reveal.clear().rect(540,220,590*progress,525).fill(0xffffff);
        tool.visible=working;
        if(tool.visible && action) {
          tool.texture=texture(action==='stamp'?propFile('wax_stamped'):tools[action].file);
          const scale=150/tool.texture.width;
          tool.scale.set(scale);
          const p=age/800;
          tool.position.set(1015-347*p,581+(1-p)*18-Math.sin(p*Math.PI*5)*25);
          tool.rotation=-(1-p)*.33+Math.sin(p*Math.PI*2)*.28;
          tool.alpha=Math.min(1,p*9,(1-p)*6);
        }
      }else room.visible=false;
      room.scale.set(width/1672,height/941);
    },
    destroy(){old?.destroy(true);fresh?.destroy(true);backdrop.destroy(true);},
  };
}
