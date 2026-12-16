import {useEffect,useRef} from 'react';
import {Application,Graphics} from 'pixi.js';

type Field={motion:boolean;stopped:number;line:number[];surge:number;charged:number[]};
type Spark={x:number;y:number;vx:number;vy:number;life:number};

export function Current(props:Field){
  const host=useRef<HTMLDivElement>(null),live=useRef(props);
  live.current=props;
  useEffect(()=>{
    const target=host.current;if(!target)return;
    const app=new Application();
    let disposed=false,ready=false,observer:ResizeObserver|undefined;
    const visible=()=>{if(ready){if(document.hidden||!live.current.motion)app.stop();else app.start();}};
    const sync=()=>{visible();if(ready&&!live.current.motion){ink.clear();app.render();}};
    const ink=new Graphics();
    let previous=-1,previousSurge=0,clock=0,arcs=0;
    let sparks:Spark[]=[];
    const burst=(x:number,y:number,n:number)=>{
      for(let i=0;i<n;i++){
        const a=i*2.4,r=22+Math.random()*180;
        sparks.push({x,y,vx:Math.cos(a)*r,vy:Math.sin(a)*r-75,life:.45+Math.random()*.55});
      }
    };
    function bolt(x:number,y:number,ex:number,ey:number,scale:number){
      const shape=[x,y];
      for(let i=1;i<13;i++)shape.push(x+(ex-x)*i/13+(Math.random()-.5)*scale,
        y+(ey-y)*i/13+(Math.random()-.5)*scale);
      shape.push(ex,ey);
      for(const [width,alpha] of [[15,.09],[6,.32],[1.8,.96]]){
        ink.poly(shape,false).stroke({width,color:width>2?0x14eac8:0xe1ffff,alpha});
      }
    }
    const render=()=>{
      const f=live.current,w=app.screen.width,h=app.screen.height;
      const dt=Math.min(.05,app.ticker.deltaMS/1000);clock+=dt;ink.clear();
      const cx=(i:number)=>(i%5+.5)*w/5,cy=(i:number)=>(Math.floor(i/5)+.5)*h/3;
      if(f.stopped!==previous){
        if(previous>=0&&f.stopped>previous)burst((f.stopped-.5)*w/5,h-10,23);
        previous=f.stopped;
      }
      if(previousSurge!==f.surge){
        previousSurge=f.surge;arcs=.38;
        for(const i of f.charged)burst(cx(i),cy(i),22);
      }
      if(arcs>0){
        arcs-=dt;
        for(const i of f.charged)bolt(cx(i),0,cx(i),cy(i),w*.047);
      }
      if(f.line.length){
        const route=f.line.flatMap(i=>[cx(i),cy(i)]);
        ink.poly(route,false).stroke({width:10,color:0xffae51,alpha:.22});
        ink.poly(route,false).stroke({width:2.4,color:0xffefac,alpha:.8});
        const point=clock*2% (f.line.length-1),k=Math.floor(point),a=point-k;
        ink.circle(cx(f.line[k])*(1-a)+cx(f.line[k+1])*a,cy(f.line[k])*(1-a)+cy(f.line[k+1])*a,6).fill(0xffffff);
      }
      for(let i=0;i<30;i++){
        const y=h-((clock*(13+i%8*3)+i*99)%h);
        ink.circle((i*.618%1)*w+Math.cos(i+clock)*10,y,1+i%3*.45).fill({color:0x99ffe0,alpha:.15+.1*Math.sin(clock+i)});
      }
      sparks=sparks.filter(p=>(p.life-=dt)>0);
      for(const p of sparks){
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=350*dt;
        ink.moveTo(p.x,p.y).lineTo(p.x-p.vx*.035,p.y-p.vy*.035).stroke({color:0xffde90,width:2.2,alpha:p.life});
      }
    };
    void app.init({width:1,height:1,autoStart:false,antialias:true,backgroundAlpha:0,preference:'webgl',
      resolution:Math.min(devicePixelRatio,1.5),autoDensity:true}).then(()=>{
      if(disposed){app.destroy(true);return;}
      target.appendChild(app.canvas);app.stage.addChild(ink);app.ticker.add(render);app.ticker.maxFPS=60;
      const resize=()=>{app.renderer.resize(Math.max(1,target.clientWidth),Math.max(1,target.clientHeight));};
      observer=new ResizeObserver(resize);observer.observe(target);resize();ready=true;sync();
      document.addEventListener('visibilitychange',visible);
      target.addEventListener('lab-motion',sync);
    }).catch(()=>{ /* The HTML reels and highlighted winning cells remain playable. */ });
    return()=>{disposed=true;observer?.disconnect();document.removeEventListener('visibilitychange',visible);
      target.removeEventListener('lab-motion',sync);if(ready)app.destroy(true,{children:true});else ink.destroy();};
  },[]);
  useEffect(()=>{host.current?.dispatchEvent(new Event('lab-motion'));},[props.motion]);
  return <div ref={host} className="lab-current" aria-hidden="true"/>;
}
