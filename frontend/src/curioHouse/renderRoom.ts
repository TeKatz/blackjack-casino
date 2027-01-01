import {Application, Assets, Container, Graphics, Sprite} from 'pixi.js';
import type {Texture} from 'pixi.js';
import {art} from './protocol';
import {candleLight, heldFrame, rainLayer} from './effects';
import type {Manifest} from './effects';
import {HEIGHT, WIDTH, isNear, ledger, propFile, waxCenter, workCenter} from './sceneLayout';
import type {Drag, Prop, View} from './sceneLayout';

export type RoomState = {
  view:View; motion:boolean; customer:{kind:number; key:string}|null; props:Prop[];
  drag:Drag|null; zoom:boolean; book:boolean;
};
type Refs = {display:HTMLDivElement; front:HTMLDivElement; bench:HTMLDivElement};
const frontFile = 'scenes/shop_front_dark.png';
const benchFile = 'scenes/workbench_left_dark.png';
const counterFile = 'scenes/counter_foreground_dark.png';
const poses = ['visitor','dealer','collector'];
const ease = (n:number) => n*n*(3-2*n);
const blend = (from:number,to:number,t:number) => from+(to-from)*t;

export async function renderRoom(refs:Refs, getState:()=>RoomState, signal:AbortSignal) {
  const response = await fetch(art('manifest.json'),{signal});
  if (!response.ok) throw new Error('Curio House scene manifest failed to load');
  const manifest:Manifest = await response.json();
  const files = Object.keys(manifest.art);
  const loaded = await Assets.load<Texture>(files.map(art));
  if (signal.aborted) return;
  const texture = (file:string) => loaded[art(file)];
  const app = new Application();
  await app.init({
    preference:'webgl', background:0x100c0b, antialias:true, autoDensity:true,
    resolution:Math.min(2,window.devicePixelRatio || 1), resizeTo:refs.display,
  });
  const cleanups:(()=>void)[] = [];
  const dispose = () => {
    app.destroy({removeView:true},{children:true});
    cleanups.forEach(cleanup=>cleanup());
  };
  if (signal.aborted) { dispose(); return; }
  signal.addEventListener('abort',dispose,{once:true});
  refs.display.append(app.canvas);

  function image(file:string, x:number, y:number, width:number, height:number, centered=false) {
    const sprite = new Sprite(texture(file));
    sprite.position.set(x,y);
    sprite.width = width;
    sprite.height = height;
    if (centered) sprite.anchor.set(.5);
    return sprite;
  }

  function room(view:View, file:string) {
    const group = new Container();
    const scenery = new Container();
    const objects = new Container();
    const props = new Container();
    scenery.addChild(image(file,0,0,WIDTH,HEIGHT));
    const rain = rainLayer(scenery,view,manifest,texture('characters/visitor_idle.png'));
    group.addChild(scenery,objects,props);
    app.stage.addChild(group);
    return {group, scenery, objects, props, rain};
  }

  const bench = room('bench',benchFile);
  const front = room('front',frontFile);
  const visitor = new Sprite();
  front.objects.addChild(visitor,image(counterFile,-50,605,1772,651));
  const frontLight = candleLight(front.objects,'front');
  const benchLight = candleLight(bench.objects,'bench');
  cleanups.push(frontLight.destroy,benchLight.destroy);

  function candle(parent:Container, x:number, y:number, size:number) {
    const sprite = new Sprite();
    parent.addChild(sprite);
    return (time:number) => {
      const file = heldFrame(manifest,'candle_idle',time);
      sprite.texture = texture(file);
      sprite.anchor.set(...manifest.art[file].pivot_normalized);
      sprite.position.set(x,y);
      sprite.scale.set(size);
    };
  }
  const frontCandle = candle(front.props,253,687,.32);
  const benchCandle = candle(bench.props,1440,711,.36);
  const propSprites = new Map<string,Sprite>();
  const lens = new Container();
  const lensMask = new Graphics();
  const lensObject = new Sprite();
  const lensRim = new Graphics();
  lensObject.anchor.set(.5);
  lensObject.mask = lensMask;
  lens.addChild(lensMask,lensObject,lensRim);
  const dropCue = new Graphics();
  const dragged = new Sprite();
  dragged.anchor.set(.5);
  bench.props.addChild(dropCue,lens,dragged);

  const book = image(propFile('ledger_open'),ledger.x,ledger.y,770,656,true);
  book.visible = false;
  app.stage.addChild(book);
  let previousProps:Prop[]|null = null;
  let previousDrag:Drag|null = null;
  let lastPose = '';
  let lastCustomer = '';
  let lastRain = -1;
  let elapsed = 0;
  let arrival = 0;
  let pan = 0;
  let panStart = 0;
  let panTarget = 0;
  let panElapsed = 430;
  let zoom = 0;
  let open = 0;
  let lightTime = -1;
  let lastView:View|null = null;

  function updateProps(props:Prop[]) {
    const visible = new Set(props.map(prop=>prop.id));
    for (const [id,sprite] of propSprites) {
      if (visible.has(id)) continue;
      sprite.destroy();
      propSprites.delete(id);
    }
    for (const prop of props) {
      let sprite = propSprites.get(prop.id);
      if (!sprite) {
        sprite = new Sprite();
        sprite.anchor.set(.5);
        propSprites.set(prop.id,sprite);
        bench.props.addChildAt(sprite,bench.props.children.length-3);
      }
      sprite.texture = texture(prop.file);
      sprite.position.set(prop.x,prop.y);
      const size = manifest.art[prop.file].size;
      sprite.scale.set(Math.min(prop.width/size[0],prop.height/size[1]));
    }
  }

  function dragSprite(drag:Drag|null, props:Prop[], zoomed:boolean) {
    dragged.visible = Boolean(drag?.moved);
    dropCue.visible = false;
    const item = props.find(prop=>prop.id.startsWith('work-'));
    const showLens = Boolean(item && (zoomed || drag?.prop.tool === 'inspect' && drag.moved));
    lens.visible = showLens;
    if (previousDrag) {
      const original = propSprites.get(previousDrag.prop.id);
      if (original) original.alpha = 1;
    }
    if (drag?.moved) {
      const {prop,point} = drag;
      const original = propSprites.get(prop.id);
      if (original) original.alpha = .21;
      dragged.position.set(point.x,point.y);
      dragged.texture = texture(prop.file);
      const size = manifest.art[prop.file].size;
      dragged.scale.set(Math.min(prop.width/size[0],prop.height/size[1]));
      dragged.alpha = prop.tool === 'inspect' ? .64 : .93;
      const stamping = prop.id.startsWith('work-') && props.some(entry=>entry.file===propFile('wax_blank'));
      const target = stamping ? waxCenter : workCenter;
      if (stamping || prop.tool && item || prop.id.startsWith('piece-')) {
        const over = isNear(point,target,stamping?64:120,stamping?61:98);
        dropCue.visible = true;
        dropCue.clear().ellipse(target.x,target.y+25,stamping?47:94,stamping?25:44)
          .stroke({color:0xe6b984,width:2,alpha:over ? .72 : .3});
      }
    }
    if (item && showLens) {
      const point = drag?.moved && drag.prop.tool === 'inspect' ? drag.point : workCenter;
      const radius = 68;
      lensMask.clear().circle(point.x,point.y,radius).fill(0xffffff);
      lensRim.clear().circle(point.x,point.y,radius).stroke({color:0xc9a16c,width:3,alpha:.84});
      lensObject.texture = texture(item.file);
      lensObject.position.set(point.x + (item.x-point.x)*1.6,point.y+(item.y-point.y)*1.6);
      const size = manifest.art[item.file].size;
      lensObject.scale.set(Math.min(item.width/size[0],item.height/size[1])*1.63);
    }
    previousDrag = drag;
  }

  function place(layer:typeof front, node:HTMLDivElement, offset:number, magnification:number, opacity:number,
      interactive:boolean, width:number, height:number) {
    layer.group.visible = opacity > .001;
    layer.group.alpha = opacity;
    layer.group.position.set(offset*width/WIDTH,0);
    layer.group.scale.set(width/WIDTH,height/HEIGHT);
    const zx = (1-magnification)*workCenter.x;
    const zy = (1-magnification)*workCenter.y;
    layer.props.position.set(zx,zy);
    layer.props.scale.set(magnification);
    layer.objects.position.set(zx*.85,zy*.85);
    layer.objects.scale.set(1+(magnification-1)*.85);
    layer.scenery.position.set(offset*.24+zx*.65,zy*.65);
    layer.scenery.scale.set(1+(magnification-1)*.65);
    node.style.transform = 'translate('+((offset+zx)*width/WIDTH)+'px,'+(zy*height/HEIGHT)+'px) scale('+magnification+')';
    node.style.visibility = interactive ? 'visible' : 'hidden';
  }

  function visitorPose(state:RoomState) {
    visitor.visible = state.customer !== null;
    if (!state.customer) { lastCustomer = ''; return null; }
    const {key,kind} = state.customer;
    if (lastCustomer !== key) { lastCustomer = key; arrival = elapsed; }
    const age = state.motion ? elapsed-arrival : 2400;
    const progress = ease(Math.min(1,age/1600));
    const name = poses[kind];
    const walking = kind===0 ? 'visitor_approach' : name+'_walk';
    const pose = age < 1600 ? heldFrame(manifest,walking,age) :
      kind === 0 ? (age < 1800 ? 'characters/visitor_stop.png':'characters/visitor_wait.png') :
      age < 2080 ? heldFrame(manifest,name+'_interaction',age-1600) : 'characters/'+name+'_idle.png';
    if (pose !== lastPose) {
      visitor.texture = texture(pose);
      visitor.anchor.set(...manifest.art[pose].pivot_normalized);
      visitor.scale.set(1.14);
      lastPose = pose;
    }
    visitor.position.set(blend(1100,1007,progress),blend(744,805,progress));
    visitor.alpha = Math.min(1,.65+progress);
    visitor.scale.set(blend(.93,1.14,progress));
    const source = visitor.texture.source.resource;
    return source instanceof HTMLImageElement || source instanceof ImageBitmap ? {sprite:visitor,image:source} : null;
  }

  app.ticker.add(ticker=>{
    const state = getState();
    const dt = ticker.elapsedMS;
    if (state.motion) elapsed += dt;
    const width = app.screen.width;
    const height = app.screen.height;
    const target = state.view === 'bench' ? 1 : 0;
    if (target !== panTarget) {
      panStart = pan;
      panTarget = target;
      panElapsed = 0;
    }
    panElapsed = state.motion ? Math.min(430,panElapsed+dt) : 430;
    pan = blend(panStart,panTarget,ease(panElapsed/430));
    const zoomTarget = state.zoom && target===1 ? 1 : 0;
    zoom = state.motion ? blend(zoom,zoomTarget,Math.min(1,dt/60)) : zoomTarget;
    const bookTarget = state.book ? 1 : 0;
    open = state.motion ? blend(open,bookTarget,Math.min(1,dt/68)) : bookTarget;
    place(front,refs.front,pan*710,1,1-pan,target===0 && pan<.06,width,height);
    place(bench,refs.bench,(pan-1)*750,1+zoom*.18,pan,target===1 && pan>.94,width,height);
    const relight = lastView !== state.view || previousDrag !== state.drag;
    lastView = state.view;
    if (previousProps !== state.props) {
      updateProps(state.props);
      previousProps = state.props;
      lightTime = -1;
    }
    dragSprite(state.drag,state.props,state.zoom);
    const figure = visitorPose(state);
    if (lastRain !== elapsed || relight) {
      if (front.group.visible) front.rain(elapsed+9600);
      if (bench.group.visible) bench.rain(elapsed+9600);
      lastRain = elapsed;
    }
    if (lightTime !== elapsed || relight) {
      frontCandle(elapsed);
      benchCandle(elapsed+133);
      if (front.group.visible) frontLight.render(elapsed,[],figure);
      if (bench.group.visible) {
        const drag = state.drag?.moved ? state.drag : null;
        const casters = drag ? state.props.map(prop=>prop.id===drag.prop.id ? {...prop,...drag.point} : prop) : state.props;
        benchLight.render(elapsed,casters,null);
      }
      lightTime = elapsed;
    }
    book.visible = open>.01;
    book.alpha = open;
    book.position.set(blend(ledger.x,836,open)*width/WIDTH,blend(ledger.y,490,open)*height/HEIGHT);
    const size = blend(.19,1,open);
    book.width = 770*width/WIDTH*size;
    book.height = 656*height/HEIGHT*size;
    book.rotation = (1-open)*-.14;
  });
}
