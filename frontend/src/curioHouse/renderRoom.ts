import {Application, Assets, Container, Graphics, Sprite, Texture} from 'pixi.js';
import {art,diegetic,refinement,restoration,pieceFiles} from './protocol';
import {antiquityFiles} from './antiquityArt';
import {patina} from './patina';
import {catLayer} from './cat';
import type {DiegeticArt} from './cat';
import {counterLayer} from './renderCounter';
import type {CounterPiece} from './renderCounter';
import {workshopLayer} from './renderWorkshop';
import type {RestorationView} from './renderWorkshop';
import {flame,lighting,rainLayer} from './effects';
import type {Manifest,Refinement} from './effects';
import {HEIGHT, WIDTH, candle, doorShape, geometry, toPlacement} from './sceneLayout';
import type {Drag, Prop, View} from './sceneLayout';

export type RoomState = {
  view:View; motion:boolean; customer:{kind:number; key:string}|null; props:Prop[]; market:readonly CounterPiece[];
  drag:Drag|null; darkness:number; knock:boolean; restoring:RestorationView|null; hovering:string|null; pet:number;
};
type Refs = {display:HTMLDivElement; front:HTMLDivElement; bench:HTMLDivElement};
const poses = ['visitor_wait','dealer_idle','collector_idle'];
const leftWall = -Math.PI/2;
const ease = (n:number) => n*n*(3-2*n);
const blend = (from:number,to:number,t:number) => from+(to-from)*t;

export async function renderRoom(refs:Refs,getState:()=>RoomState,signal:AbortSignal,onMetadata:(reading:Refinement['reading'],pack:DiegeticArt)=>void) {
  async function metadata<T>(file:string):Promise<T> {
    const response=await fetch(art(file),{signal});
    if(!response.ok) throw new Error('Curio House scene manifest failed to load');
    return response.json();
  }
  const [manifest,pack,v5]=await Promise.all([
    metadata<Manifest>('manifest.json'),metadata<Refinement>(refinement('manifest.json')),metadata<DiegeticArt>(diegetic('manifest.json')),
  ]);
  const files=[
    'scenes/shop_front_dark.png','scenes/counter_foreground_dark.png',
    restoration('scenes/workbench_left_consistent.png'),restoration('scenes/convex_mirror_interior.png'),
    ...v5.cat.frames.map(frame=>diegetic(frame.file)),
    ...antiquityFiles,
    ...v5.props.map(prop=>diegetic(prop.file)),
    ...pieceFiles.slice(0,6).map(name=>restoration('restoration/'+name+'.png')),
    ...poses.map(name=>'characters/'+name+'.png'),'props/seal_matrix.png','props/wax_blank.png','props/wax_stamped.png',
    ...['candle_unlit','ledger_closed','ink_and_quill','magnifier','cleaning_brush','polish_cloth',
      'garnet_ring','compass','goblet','manuscript','reliquary'].map(name=>refinement('props/'+name+'.png')),
    ...pack.passerby.frames.map(frame=>refinement(frame.path)),
  ];
  const loaded=await Assets.load<Texture>(files.map(art));
  const texture=(file:string)=>loaded[art(file)];
  if(signal.aborted) return;
  const app=new Application();
  await app.init({preference:'webgl',background:0x100c0b,antialias:true,autoDensity:true,
    resolution:Math.min(2,window.devicePixelRatio || 1),resizeTo:refs.display});
  const cleanups:(()=>void)[]=[];
  const dispose=()=>{
    app.destroy({removeView:true},{children:true});
    cleanups.forEach(cleanup=>cleanup());
  };
  if(signal.aborted){dispose();return;}
  signal.addEventListener('abort',dispose,{once:true});
  refs.display.append(app.canvas);
  // A viewport change can arrive before CSS has sized the letterboxed room.
  // Observe the actual play surface so Pixi and the HTML hit targets stay aligned.
  const sizeObserver=new ResizeObserver(()=>{
    const {clientWidth,clientHeight}=refs.display;
    if(clientWidth>0 && clientHeight>0 && (app.screen.width!==clientWidth || app.screen.height!==clientHeight)) app.resize();
  });
  sizeObserver.observe(refs.display);
  cleanups.push(()=>sizeObserver.disconnect());
  onMetadata(pack.reading,v5);

  function image(file:string,x:number,y:number,width:number,height:number) {
    const sprite=new Sprite(texture(file));
    sprite.position.set(x,y);
    sprite.width=width;sprite.height=height;
    return sprite;
  }

  function room(view:View,file:string) {
    const group=new Container(), scenery=new Container(), objects=new Container();
    const props=new Container({sortableChildren:true});
    scenery.addChild(image(file,0,0,WIDTH,HEIGHT));
    const rain=view==='front' ? rainLayer(scenery,manifest,pack.passerby.frames.map(frame=>texture(refinement(frame.path))),
      pack.passerby,texture(restoration('scenes/convex_mirror_interior.png'))) : null;
    group.addChild(scenery,objects,props);
    app.stage.addChild(group);
    return {group,scenery,objects,props,rain};
  }

  const bench=room('bench',restoration('scenes/workbench_left_consistent.png'));
  const front=room('front','scenes/shop_front_dark.png');
  const cat=catLayer(front.scenery,v5.cat.frames.map(frame=>texture(diegetic(frame.file))),v5.cat);
  const showCounter=counterLayer(front.props,texture);
  const visitor=new Sprite();
  const doorGlow=new Graphics();
  front.objects.addChild(doorGlow,visitor,image('scenes/counter_foreground_dark.png',-50,605,1772,651));
  const frontLight=lighting(front.objects,'front'),benchLight=lighting(bench.objects,'bench');
  cleanups.push(frontLight.destroy,benchLight.destroy);
  const holder=image(candle.file,242,687,104,88);
  holder.anchor.set(...candle.anchor);
  const holderLight=image(candle.file,holder.x,holder.y,holder.width,holder.height);
  holderLight.anchor.set(...candle.anchor);
  holderLight.tint=0xf5bc78;
  holderLight.blendMode='add';
  front.props.addChild(holder,holderLight);
  const frontFlame=new Graphics(),benchFlame=new Graphics(), outline=new Graphics();
  outline.zIndex=949;
  bench.props.addChild(outline);
  const workshop=workshopLayer(app.stage,texture);
  cleanups.push(workshop.destroy);
  frontFlame.zIndex=1000;benchFlame.zIndex=1000;
  front.props.addChild(frontFlame);bench.props.addChild(benchFlame);

  const propSprites=new Map<string,{base:Sprite;lit:Sprite;weathered?:Texture;variant?:string}>();
  cleanups.push(()=>propSprites.forEach(sprites=>sprites.weathered?.destroy(true)));
  let lastCustomer='';
  let arrival=0;
  let elapsed=0;
  let heading=0,headingStart=0,headingTarget=0,panElapsed=470;
  let lastRain=-1;
  let doorFade=0,drawnDoorFade=-1;
  let lastLighting=-1;
  let previous:RoomState|null=null;

  function setProps(props:Prop[]) {
    const active=new Set(props.map(prop=>prop.id));
    for(const [id,sprites] of propSprites) {
      if(active.has(id)) continue;
      sprites.weathered?.destroy(true);
      sprites.base.destroy();
      sprites.lit.destroy();
      propSprites.delete(id);
    }
    for(const prop of props) {
      let sprites=propSprites.get(prop.id);
      const original=texture(prop.file);
      if(!sprites){
        const base=new Sprite(original),lit=new Sprite(original);
        lit.blendMode='add';
        base.anchor.set(...prop.anchor);lit.anchor.set(...prop.anchor);
        sprites={base,lit};
        propSprites.set(prop.id,sprites);
        bench.props.addChild(base,lit);
      }
      const variant=prop.file+'-'+prop.piece?.wear+'-'+prop.piece?.condition;
      if(sprites.variant!==variant){
        const finish=prop.piece?patina(original,prop.piece):null;
        sprites.base.anchor.set(...prop.anchor);
        sprites.lit.anchor.set(...prop.anchor);
        sprites.base.texture=finish??original;
        sprites.lit.texture=finish??original;
        sprites.weathered?.destroy(true);
        sprites.weathered=finish??undefined;
        sprites.variant=variant;
      }
    }
  }

  function drawFlame(graphic:Graphics,lamp:ReturnType<typeof flame>) {
    const {x,y,strength}=lamp;
    graphic.clear();
    if(strength<=.01)return;
    graphic.ellipse(x,y-2,14,18).fill({color:0xf3aa55,alpha:.045*strength});
    graphic.ellipse(x,y-2,9,12).fill({color:0xffb85e,alpha:.09*strength});
    graphic.moveTo(x-3.5,y+4).quadraticCurveTo(x-5,y-3,x+1,y-13)
      .quadraticCurveTo(x+6,y-2,x+3,y+4).quadraticCurveTo(x,y+7,x-3.5,y+4)
      .fill({color:0xffb150,alpha:strength});
    graphic.ellipse(x,y+1,1.7,3.8).fill({color:0xffedbb,alpha:strength});
  }

  function visit(state:RoomState) {
    visitor.visible=state.customer!==null;
    if(!state.customer){lastCustomer='';return null;}
    if(lastCustomer!==state.customer.key) {
      lastCustomer=state.customer.key;
      arrival=elapsed;
      const file='characters/'+poses[state.customer.kind]+'.png';
      visitor.texture=texture(file);
      visitor.anchor.set(...manifest.art[file].pivot_normalized);
    }
    const approach=state.motion?ease(Math.min(1,(elapsed-arrival)/850)):1;
    visitor.position.set(1004,793);
    visitor.scale.set(1.04);
    visitor.alpha=.45+approach*.55;
    const image=visitor.texture.source.resource;
    return image instanceof HTMLImageElement || image instanceof ImageBitmap?{sprite:visitor,image}:null;
  }

  function place(layer:typeof front,node:HTMLDivElement,offset:number,opacity:number,interactive:boolean,width:number,height:number) {
    layer.group.visible=opacity>.001;layer.group.alpha=opacity;
    layer.group.scale.set(width/WIDTH,height/HEIGHT);
    layer.group.x=offset*width/WIDTH;
    layer.scenery.x=offset*.22;
    const shift='translateX('+offset*width/WIDTH+'px)',visibility=interactive?'visible':'hidden';
    if(node.style.transform!==shift)node.style.transform=shift;
    if(node.style.visibility!==visibility)node.style.visibility=visibility;
  }

  app.ticker.add(ticker=>{
    const state=getState();
    const dt=ticker.elapsedMS;
    const now=performance.now();
    if(state.motion) elapsed+=dt;
    const target=state.view==='bench'?leftWall:0;
    if(target!==headingTarget){headingStart=heading;headingTarget=target;panElapsed=0;}
    panElapsed=state.motion?Math.min(470,panElapsed+dt):470;
    heading=blend(headingStart,headingTarget,ease(panElapsed/470));
    const {width,height}=app.screen;
    // The two painted sightlines are perpendicular. Project their centres in
    // opposite directions while handing off the visible wall toward its normal.
    const towardBench=heading/leftWall;
    place(front,refs.front,590*Math.sin(-heading),1-towardBench,target===0&&towardBench<.05,width,height);
    place(bench,refs.bench,-640*Math.sin(heading-leftWall),towardBench,target===leftWall&&towardBench>.95,width,height);
    const frontLamp=flame(elapsed,state.darkness,holder.x-8,holder.y-75,holder.y);
    const merchantCasters=showCounter(state.market,frontLamp,now,state.motion);
    const update=previous?.market!==state.market || previous?.props!==state.props || previous?.drag!==state.drag || previous?.darkness!==state.darkness
      || previous?.hovering!==state.hovering || previous?.view!==state.view || previous?.knock!==state.knock || previous?.customer?.key!==state.customer?.key;
    if(previous?.props!==state.props)setProps(state.props);
    if(elapsed-lastRain>=41 || lastRain<0 || previous?.hovering!==state.hovering || previous?.view!==state.view){
      if(front.group.visible)front.rain?.(elapsed+3300,state.motion,flame(elapsed,state.darkness,holder.x-8,holder.y-75,holder.y).strength);
      lastRain=elapsed;
    }
    if(update || merchantCasters.length || elapsed-lastLighting>45 || panElapsed<470){
      const benchFoot=geometry(candle);
      const benchLamp=flame(elapsed+230,state.darkness,benchFoot.x-benchFoot.width*.077,benchFoot.y-benchFoot.height*.86,benchFoot.y);
      outline.clear();
      const casterList=state.props.map(prop=>{
        const sprites=propSprites.get(prop.id)!;
        const held=state.drag?.moved && state.drag.prop.id===prop.id?state.drag:null;
        const g=geometry(prop,held?toPlacement(held.point):prop.placement);
        const lift=held?(held.lift??13):0;
        const light=Math.max(0,1-Math.hypot(g.x-benchLamp.x,(g.y-benchLamp.baseY)*2.0)/445)*benchLamp.strength;
        const weather=prop.piece?.wear??0;
        const tone=Math.round(255-weather*.8);
        sprites.base.tint=(tone<<16)|(Math.round(tone*(1-weather*.001))<<8)|Math.round(tone*(1-weather*.002));
        sprites.lit.tint=0xf5bc78;
        sprites.lit.alpha=light*.28;
        for(const [index,sprite] of [sprites.base,sprites.lit].entries()){
          sprite.position.set(g.x,g.y-lift);
          sprite.width=g.width*(1+lift*.0025);sprite.height=g.height*(1+lift*.0025);
          sprite.zIndex=(held?920:g.y)+index*.2;
        }
        if(held || !state.drag && state.hovering===prop.id) {
          outline.ellipse(g.x,g.y-2,Math.max(11,g.width*.53),Math.max(5,g.width*.14))
            .stroke({width:1.25,color:held?.blocked?0xb5755b:0xd1aa6d,alpha:held ? .82 : .44});
        }
        return {x:g.x,y:g.y,width:g.width,height:prop.heightCm*(g.width/prop.cm)*.68,lift,shelf:Boolean(prop.fixed && g.y<632)};
      });
      drawFlame(frontFlame,frontLamp);
      drawFlame(benchFlame,benchLamp);
      holderLight.alpha=.23*frontLamp.strength;
      const figure=visit(state);
      if(front.group.visible)frontLight.render(frontLamp,[{x:holder.x,y:holder.y,width:holder.width,height:18,lift:0},...merchantCasters],figure);
      if(bench.group.visible)benchLight.render(benchLamp,casterList,null);
      lastLighting=elapsed;
    }
    if(front.group.visible){
      cat(elapsed,now,state.pet,state.motion);
      const target=state.hovering==='door'?1:0;
      doorFade=blend(doorFade,target,Math.min(1,dt/105));
      if(Math.abs(doorFade-drawnDoorFade)>.009){
        doorGlow.clear();
        drawnDoorFade=doorFade;
        if(doorFade>.01)doorGlow.poly([...doorShape]).fill({color:0xe5c28a,alpha:.052*doorFade})
        .stroke({color:0xd2aa76,width:1.4,alpha:.42*doorFade});
      }
    }
    workshop.render(state.restoring,now,state.motion,width,height);
    previous={...state};
  });
}
