import {useEffect,useRef,useState} from 'react';
import {Application,Assets,Container,Graphics,Rectangle,Sprite,Texture} from 'pixi.js';
import {loadAtlas,unitName,unitUrl} from './gambitAssets';
import {MAGIC_ATLAS,MAGIC_FRAMES,magicEffect} from './gambitPixelAssets';
import type {MagicEffect} from './gambitPixelAssets';
import type {AnimationName,CombatCue,UnitAtlas,UnitFrame} from './gambitAssets';
type Fighter={sprite:Sprite;animations:Partial<Record<AnimationName,Texture[]>>;idle:Texture[];scale:number;side:1|-1};
type Particle={x:number;y:number;vx:number;vy:number;size:number;life:number;color:number};
const duration=760;
const colors:Record<CombatCue['kind'],number>={attack:0xffcb95,magic:0xc0a1ff,poison:0x9be577,guard:0x9edbff,heal:0xb4e9a1,energy:0xf5c873,enemy:0xff947f};
function frameTexture(base:Texture,f:UnitFrame){
 const [x,y,w,h]=f.frame,[sw,sh]=f.source,[tx,ty,tw,th]=f.trim;
 return new Texture({source:base.source,frame:new Rectangle(x,y,f.rotated?h:w,f.rotated?w:h),orig:new Rectangle(0,0,sw,sh),trim:new Rectangle(tx,ty,tw,th),rotate:f.rotated?2:0});
}
function fighter(base:Texture,atlas:UnitAtlas,side:1|-1,scale:number):Fighter{
 base.source.scaleMode='nearest';
 const animations:Partial<Record<AnimationName,Texture[]>>={};
 for(const [key,frames] of Object.entries(atlas.frames))animations[key as AnimationName]=frames.map(f=>frameTexture(base,f));
 const idle=animations.breathing?.length?animations.breathing:animations.idle??[];
 if(!idle.length)throw Error('Missing idle animation');
 const sprite=new Sprite(idle[0]);sprite.anchor.set(.5,.67);
 return {sprite,animations,idle,scale,side};
}
function animate(f:Fighter,name:AnimationName,ms:number,loop:boolean,span:number){
 const seq=f.animations[name]?.length?f.animations[name]!:f.idle;
 const idx=loop?Math.floor(ms/85)%seq.length:Math.min(seq.length-1,Math.floor(Math.max(0,ms)/span*seq.length));
 if(f.sprite.texture!==seq[idx])f.sprite.texture=seq[idx];
}
export function GambitArena({hero,enemy,act,cue,motionEnabled,onReady}:{hero:number;enemy:number;act:number;cue:CombatCue|null;motionEnabled:boolean;onReady:(ready:boolean)=>void}){
 const host=useRef<HTMLDivElement>(null),latest=useRef({cue,motionEnabled}),notify=useRef(onReady),[failed,setFailed]=useState(false);
 latest.current={cue,motionEnabled};notify.current=onReady;
 useEffect(()=>{
  const el=host.current,heroName=unitName(hero),enemyName=unitName(0,enemy);if(!el||!heroName||!enemyName)return;
  let cancelled=false,initialized=false,disposed=false,observer:ResizeObserver|undefined;
  const app=new Application(),owned:Texture[]=[];let tick:(()=>void)|undefined;
  const cleanup=()=>{if(disposed||!initialized)return;disposed=true;observer?.disconnect();if(tick)app.ticker.remove(tick);app.destroy({removeView:true},{children:true,texture:false,textureSource:false});for(const t of owned)t.destroy(false);};
  notify.current(false);setFailed(false);
  async function start(){
   try{
    await app.init({width:Math.max(1,el!.clientWidth),height:Math.max(1,el!.clientHeight),resolution:Math.min(window.devicePixelRatio||1,2),autoDensity:true,backgroundAlpha:0,antialias:false,preference:'webgl'});
    initialized=true;if(cancelled){cleanup();return;}
    const [ha,ea,ht,et,magicAtlas]=await Promise.all([loadAtlas(heroName!),loadAtlas(enemyName!),Assets.load<Texture>(unitUrl(heroName!,'png')),Assets.load<Texture>(unitUrl(enemyName!,'png')),Assets.load<Texture>(MAGIC_ATLAS).catch(()=>null)]);
    if(cancelled){cleanup();return;}
    const world=new Container(),fx=new Graphics(),shadows=new Graphics();
    const a=fighter(ht,ha,1,1),b=fighter(et,ea,-1,enemy>=24?1.32:1.04);
    for(const f of [a,b])for(const arr of Object.values(f.animations))owned.push(...arr);
    const magicTextures:Partial<Record<MagicEffect,Texture[]>>={};
    const spell=new Sprite(Texture.EMPTY);spell.anchor.set(.5);spell.visible=false;
    if(magicAtlas){magicAtlas.source.scaleMode='nearest';for(const name of Object.keys(MAGIC_FRAMES) as MagicEffect[]){const range=MAGIC_FRAMES[name],frames=Array.from({length:range.count},(_,i)=>{const index=range.first+i;return new Texture({source:magicAtlas.source,frame:new Rectangle((index%10)*64,Math.floor(index/10)*64,64,64)});});magicTextures[name]=frames;owned.push(...frames);}}
    app.stage.addChild(world);world.addChild(shadows,a.sprite,b.sprite,fx,spell);
    let w=0,h=0;
    const resize=()=>{if(cancelled)return;const nw=Math.max(1,el!.clientWidth),nh=Math.max(1,el!.clientHeight);if(nw===w&&nh===h)return;w=nw;h=nh;app.renderer.resize(w,h);};
    resize();observer=new ResizeObserver(resize);observer.observe(el!);el!.appendChild(app.canvas);
    let elapsed=0,started=-10000,last=-1,active:CombatCue|null=null,particles:Particle[]=[];
    const position=(f:Fighter,x:number,y:number,offset:number)=>{
     const sourceSize=Math.max(f.sprite.texture.orig.width,f.sprite.texture.orig.height);
     const scale=Math.min(w*.26,h*.98)/sourceSize*f.scale;
     // Clamp the actual trimmed image above the reserved information strip.
     const tex=f.sprite.texture,top=(tex.trim?.y??0)-tex.orig.height*.67,bottom=top+(tex.trim?.height??tex.orig.height);
     f.sprite.scale.set(scale*f.side,scale);f.sprite.position.set(x+offset,Math.max(-top*scale+6,Math.min(y,h-16-bottom*scale)));
    };
    tick=()=>{
     if(cancelled)return;const dt=Math.min(50,app.ticker.deltaMS);elapsed+=dt;
     const current=latest.current;
     if(current.cue&&current.cue.revision!==last){last=current.cue.revision;active=current.cue;started=elapsed;particles=[];const target=active.kind==='enemy'||['guard','heal','energy'].includes(active.kind)?w*.25:w*.75;for(let i=0;i<34;i++){const angle=i*2.399963,velocity=.035+(i%7)*.024;particles.push({x:target,y:h*.47,vx:Math.cos(angle)*velocity,vy:Math.sin(angle)*velocity-.035,size:1.5+i%4,life:500+i%6*55,color:colors[active.kind]});}}
     const age=elapsed-started,playing=!!active&&age<duration&&current.motionEnabled;
     let playerOffset=0,enemyOffset=0;const floor=h*.69,px=w*.25,ex=w*.75;
     if(playing&&active){
      const swing=Math.sin(Math.PI*Math.min(1,age/duration));
      if(active.kind==='enemy'){animate(b,'attack',age,false,duration);enemyOffset=-w*.055*swing;if(active.playerLoss>0&&age>220)animate(a,'hit',age-220,false,280);else animate(a,'idle',elapsed,true,1);}
      else{animate(a,'attack',age,false,duration);if(active.kind==='attack')playerOffset=w*.055*swing;if(active.dead&&age>200)animate(b,'death',age-200,false,560);else if(active.enemyLoss>0&&age>210)animate(b,'hit',age-210,false,300);else animate(b,'idle',elapsed,true,1);}
     }else{animate(a,'idle',current.motionEnabled?elapsed:0,true,1);if(active?.dead)animate(b,'death',1000,false,760);else animate(b,'idle',current.motionEnabled?elapsed:0,true,1);}
     position(a,px,floor,playerOffset);position(b,ex,floor,enemyOffset);
     a.sprite.tint=playing&&active?.playerLoss&&age>210&&age<340?0xffb3a5:0xffffff;
     b.sprite.tint=playing&&active?.enemyLoss&&age>210&&age<340?0xffb3a5:0xffffff;
     shadows.clear();
     // Contact shadows follow the individual sprite footprint, not viewport width.
     for(const f of [a,b]){
      const tex=f.sprite.texture,scale=Math.abs(f.sprite.scale.x),height=(tex.trim?.height??tex.orig.height)*scale,width=(tex.trim?.width??tex.orig.width)*scale;
      const bottom=f.sprite.y+((tex.trim?.y??0)+(tex.trim?.height??tex.orig.height)-tex.orig.height*.67)*scale;
      const radius=Math.max(5,Math.min(w*.034,width*.19,h*.13)),y=Math.min(h-5,bottom-height*.12);
      shadows.ellipse(f.sprite.x,y,radius,Math.max(2,Math.min(7,radius*.14))).fill({color:0x090812,alpha:.25});
      shadows.ellipse(f.sprite.x,y,radius*.65,Math.max(1.5,Math.min(4,radius*.09))).fill({color:0x090812,alpha:.28});
     }
     fx.clear();spell.visible=false;
     if(playing&&active){const color=colors[active.kind],progress=age/duration,target=active.kind==='enemy'||['guard','heal','energy'].includes(active.kind)?px:ex;
      const effect=magicEffect(active),frames=effect?magicTextures[effect.name]:undefined;
      if(effect&&frames?.length&&age>=90&&age<720){
       const p=Math.max(0,Math.min(1,(age-90)/630)),frame=Math.min(frames.length-1,Math.floor(p*frames.length));
       if(spell.texture!==frames[frame])spell.texture=frames[frame];
       const travel=Math.min(1,p*1.65),x=effect.projectile?px+(target-px)*travel:target;
       spell.position.set(x,h*.48-(effect.projectile?Math.sin(travel*Math.PI)*h*.11:0));const size=Math.min(h*.68,w*.14,190);spell.scale.set(size/64);spell.tint=effect.tint;spell.alpha=p>.82?Math.max(0,(1-p)/.18):1;spell.visible=true;
      }
      if(!frames?.length&&(active.kind==='magic'||active.kind==='poison')){const flight=Math.min(1,age/300),x=px+(ex-px)*flight;fx.circle(x,h*.47-Math.sin(flight*Math.PI)*h*.16,10+6*Math.sin(flight*Math.PI)).fill({color,alpha:Math.max(0,1-progress)});}
      if(active.kind==='attack'||active.kind==='enemy'){const arc=Math.max(0,1-Math.abs(progress-.45)*3.3);fx.moveTo(target-w*.065,h*.57).quadraticCurveTo(target+w*.055,h*.2,target+w*.09,h*.42).stroke({color,width:3+arc*6,alpha:arc});}
      if(!frames?.length&&['guard','heal','energy','poison'].includes(active.kind))fx.ellipse(target,h*.53,Math.max(2,w*.07*(.65+progress)),h*.22*(.65+progress)).stroke({color,width:3,alpha:Math.max(0,1-progress)});
      if(age>180)for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life>0)fx.circle(p.x,p.y,p.size).fill({color:p.color,alpha:Math.min(1,p.life/260)});}
     }
    };
    tick();app.render();app.ticker.add(tick);notify.current(true);
   }catch{if(!cancelled){setFailed(true);notify.current(false);}cleanup();}
  }
  void start();
  return()=>{cancelled=true;observer?.disconnect();cleanup();};
 },[hero,enemy,act]);
 return <div ref={host} className={'gambit-pixi-arena'+(failed?' failed':'')} aria-hidden="true"/>;
}
