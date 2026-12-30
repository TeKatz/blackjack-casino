import {Container,Graphics,ImageSource,Sprite,Texture} from 'pixi.js';
import {depthRegion} from './depthArt';
import {cropTexture,MINE_CELL} from './expeditionScene';
import type {Catalog,Run} from './protocol';

export class DepthsScene {
  readonly structures = new Container();
  readonly light = new Graphics();
  private core:Sprite;
  private distributor:Sprite;
  private lens:Sprite;
  private stages:Texture[];
  private anchors:(readonly [number,number])[];
  private visibleCore = false;

  constructor(private catalog:Catalog,source:ImageSource,items:ImageSource) {
    const offline = depthRegion('depths-structures.png','core_inactive');
    const online = depthRegion('depths-structures.png','core_active');
    const feeder = depthRegion('depths-structures.png','geothermal_distributor');
    this.stages = [cropTexture(source,offline.frame),cropTexture(source,online.frame)];
    this.anchors = [offline.anchor,online.anchor];
    this.core = new Sprite(this.stages[0]);
    this.core.scale.set(.34);
    this.core.anchor.set(...offline.anchor);
    this.core.position.set((catalog.coreX+.5)*MINE_CELL,(catalog.coreY+1)*MINE_CELL);
    this.distributor = new Sprite(cropTexture(source,feeder.frame));
    this.distributor.anchor.set(...feeder.anchor);
    this.distributor.scale.set(.18);
    this.distributor.position.set((catalog.coreX-2.15)*MINE_CELL,(catalog.coreY+1)*MINE_CELL);
    const lens = depthRegion('depths-items.png','thermal_lens');
    this.lens = new Sprite(cropTexture(items,lens.frame));
    this.lens.anchor.set(.5);
    this.lens.scale.set(.145);
    this.lens.position.set(16.5*MINE_CELL,267.5*MINE_CELL);
    this.structures.addChild(this.distributor,this.core,this.lens);
  }

  hit(run:Run,x:number,y:number) {
    return this.visibleCore && run.nearCore && Math.abs(this.core.x-x) <= this.core.width*.54
      && y <= this.core.y+3 && y >= this.core.y-this.core.height;
  }

  update(run:Run,camera:number,height:number,now:number,motion:boolean,suspended:boolean) {
    const lab = this.catalog.depots[3];
    const online = run.depths.activated;
    const near = (y:number)=> y*MINE_CELL >= camera-2*MINE_CELL && y*MINE_CELL <= camera+height+2*MINE_CELL;
    this.visibleCore = (run.expedition.restored & 8) !== 0 && near(this.catalog.coreY);
    this.core.visible = this.distributor.visible = this.visibleCore;
    if (this.visibleCore) {
      const stage = Number(online);
      this.core.texture = this.stages[stage];
      this.core.anchor.set(...this.anchors[stage]);
      this.core.tint = run.nearCore ? 0xffffff : 0xc4c8c2;
      this.distributor.tint = (run.depths.modules & 1) !== 0 ? 0xc6ffec : 0x8a8070;
    }
    this.lens.visible = (run.expedition.restored & 8) !== 0 && !run.depths.lens && near(267);
    this.light.clear();
    if (this.lens.visible) this.light.circle(this.lens.x,this.lens.y,19).fill({color:0xffb975,alpha:.18});
    if ((run.expedition.restored & 8) !== 0 && near(lab.y)) {
      const x=(lab.x+1.65)*MINE_CELL,y=(lab.y+1)*MINE_CELL-43;
      const active = run.charging && Math.abs(run.y-lab.y) <= 10;
      const pulse = active && motion && !suspended ? 0.84+0.16*Math.sin(now/160) : .72;
      this.light.circle(x,y,active?12:7).fill({color:0x76e3cf,alpha:pulse*.2})
        .circle(x,y,3).fill({color:0xb8f9e2,alpha:pulse});
    }
    if (run.depths.focus && near(175)) {
      const x=10.5*MINE_CELL,y=176*MINE_CELL;
      this.light.moveTo(x-7,y-3).lineTo(x-7,y-22).lineTo(x+7,y-22).lineTo(x+7,y-3)
        .stroke({color:0xb99d68,width:3,alpha:.86}).circle(x,y-15,3).stroke({color:0xffd595,width:1.9});
    }
    if (!this.visibleCore) return;
    const cx=this.core.x,cy=this.core.y;
    const active=online || run.corePowered && !suspended;
    const pulse=active && motion && !suspended ? (1+Math.sin(now/162))*.24+.48 : .64;
    if (active) {
      const strength=online ? 1 : run.depths.activationTicks/this.catalog.coreDuration;
      this.light.circle(cx,cy-59,35).fill({color:0x58e0cb,alpha:pulse*.16*strength})
        .moveTo(this.distributor.x,cy-13).lineTo(cx-36,cy-13).lineTo(cx-19,cy-29)
        .stroke({color:0x77e4cd,width:3,alpha:pulse*strength});
      if (motion && !suspended) for(let i=0;i<7;i++){
        const progress=(now/1080+i*.17)%1;
        this.light.circle(cx+(i-3)*7+Math.sin(progress*6+i)*8,cy-46-progress*34,1.4)
          .fill({color:0xb1ffe6,alpha:(1-progress)*strength});
      }
    }
    for(let i=0;i<3;i++){
      const installed=(run.depths.modules & (1<<i))!==0;
      this.light.circle(cx+(i-1)*17,cy-16,3).fill({color:installed?0x88f6d2:0xffae57,alpha:installed?.91:.66});
    }
  }
}
