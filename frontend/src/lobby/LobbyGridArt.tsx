import {useEffect,useRef} from 'react';
import {Application} from 'pixi.js';
import {createModeScenes} from './ModeScenes';

/** One renderer for the whole grid, composited by the browser inside the scroll tree.
 * Its pixels and DOM art windows have the same scroll transform, so scrolling never
 * relies on a stale viewport-relative WebGL mask. No GPU context per game. */
export function LobbyGridArt({motionEnabled,active}:{motionEnabled:boolean;active:boolean}){
 const ref=useRef<HTMLDivElement>(null),motion=useRef(motionEnabled),enabled=useRef(active);
 const sync=useRef<()=>void>(()=>{});
 motion.current=motionEnabled;enabled.current=active;
 useEffect(()=>sync.current(),[active,motionEnabled]);
 useEffect(()=>{
  const host=ref.current,grid=host?.parentElement;if(!host||!grid)return;
  let disposed=false,app:Application|undefined,observer:ResizeObserver|undefined,cleanup=()=>{},hostVisible=true;
  const visibility=()=>sync.current();
  const nativeVisibility=(event:MessageEvent)=>{
   const m=event.data;if(m?.type==='lobby.visibility'&&typeof m.data?.visible==='boolean'){hostVisible=m.data.visible;visibility();}
  };
  window.chrome?.webview?.addEventListener('message',nativeVisibility);
  document.addEventListener('visibilitychange',visibility);
  void (async()=>{
   const instance=new Application();
   try{
    await instance.init({width:1,height:1,backgroundAlpha:0,antialias:true,resolution:Math.min(devicePixelRatio||1,1.5),autoDensity:true,preference:'webgl',autoStart:false});
    if(disposed){instance.destroy(true);return;}
    app=instance;host.appendChild(instance.canvas);instance.canvas.setAttribute('aria-hidden','true');
    const scene=createModeScenes(instance.stage,grid,()=>motion.current,true);
    cleanup=()=>scene.destroy();
    let clock=0,lastWidth=0,lastHeight=0,renderable=false;
    const size=()=>{
     const w=host.clientWidth,h=host.clientHeight;
     renderable=w>0&&h>0;
     if(!renderable)return;
     // Keep a full-content canvas bounded even on very narrow, tall layouts.
     const resolution=Math.min(devicePixelRatio||1,1.5,4096/Math.max(w,h),Math.sqrt(6_000_000/(w*h)));
     if(w!==lastWidth||h!==lastHeight||instance.renderer.resolution!==resolution){
      instance.renderer.resize(w,h,resolution);lastWidth=w;lastHeight=h;
     }
    };
    sync.current=()=>{
     size();
     if(!enabled.current||!hostVisible||document.hidden||!renderable){
      scene.invalidateVisibility();instance.ticker.stop();return;
     }
     instance.ticker.maxFPS=motion.current?30:12;
     scene.tick(clock);instance.render();instance.ticker.start();
    };
    instance.ticker.add(t=>{
     clock+=t.deltaTime/60;
     scene.tick(clock);
    });
    observer=new ResizeObserver(()=>sync.current());observer.observe(host);
    sync.current();
    void scene.ready.then(()=>{if(!disposed)sync.current();});
   }catch(error){
    console.warn('Lobby grid GPU art unavailable',error);
    cleanup();cleanup=()=>{};observer?.disconnect();sync.current=()=>{};
    try{instance.destroy(true);}catch{/* partial initialization */}
    app=undefined;
   }
  })();
  return ()=>{
   disposed=true;sync.current=()=>{};observer?.disconnect();
   document.removeEventListener('visibilitychange',visibility);
   window.chrome?.webview?.removeEventListener('message',nativeVisibility);
   cleanup();app?.destroy(true);
  };
 },[]);
 return <div ref={ref} className="lobby-grid-pixi" aria-hidden="true"/>;
}
