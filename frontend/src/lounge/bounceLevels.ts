export const stages=[1,2,3,4,5,6,7,8,9,10] as const;
export type Level=typeof stages[number];
export const names=[
  ['Sternental','Star Valley'],['Abendhafen','Sunset Harbor'],
  ['Pilzhain','Mushroom Grove'],['Eispalast','Ice Palace'],
  ['Dünenwind','Dune Winds'],['Tiefseeriff','Deep Reef'],
  ['Lavakessel','Lava Basin'],['Neonring','Neon Circuit'],
  ['Saturnbogen','Saturn Arc'],['Finsternis','Eclipse'],
];
export const hints=[
  ['Offenes Feld','Open board'],['Vier feste Rampen','Four fixed ramps'],
  ['Pilze federn die Kugel ab.','Mushrooms kick the ball away.'],
  ['Eisprismen reflektieren fast verlustfrei.','Ice prisms preserve speed.'],
  ['Wind lenkt die Kugel seitlich ab.','Crosswinds bend your shot.'],
  ['Quallen kreuzen die Strömung.','Jellies drift across the current.'],
  ['Geysire schleudern die Kugel hoch.','Geysers launch the ball upwards.'],
  ['Rotoren und ein Beschleuniger','Rotors and a speed boost'],
  ['Schwerkraft und kreisende Monde','Gravity wells and orbiting moons'],
  ['Wechselwind, Satelliten und Auftrieb','Reversing winds, satellites and lift'],
];
type Rail={x:number;y:number;dx:number;dy:number};
type Body={x:number;y:number;r:number;ax:number;ay:number;speed:number;phase:number};
type Field={x:number;y:number;r:number;kind:'wind'|'lift'|'pull'|'boost';force:number};
export function obstacles(level:Level){
  const rails:Rail[]=[],bodies:Body[]=[],fields:Field[]=[];
  function pair(x:number,y:number,dx:number,dy:number){
    rails.push({x,y,dx,dy},{x:1240-x,y,dx:-dx,dy});
  }
  function body(x:number,y:number,r:number,ax=0,ay=0,speed=0,phase=0){
    bodies.push({x,y,r,ax,ay,speed,phase});
  }
  function wheel(x:number,y:number,n:number,speed:number){
    for(let i=0;i<n;i++)body(x,y,23,85,85,speed,i*2*Math.PI/n);
  }
  function zone(x:number,y:number,r:number,kind:Field['kind'],force:number){
    fields.push({x,y,r,kind,force});
  }
  switch(level){
    case 3:
      for(const x of [230,620,1010])body(x,275,32);
      for(const x of [425,815])body(x,520,39);
      break;
    case 4:
      pair(160,380,155,-170);pair(315,210,115,130);
      pair(590,435,-165,160);body(620,300,30);
      break;
    case 5:
      pair(110,420,180,120);
      zone(390,275,135,'wind',1450);zone(850,275,135,'wind',-1450);
      zone(620,540,125,'wind',1200);
      break;
    case 6:
      body(620,275,36,195,0,1.6);
      body(280,485,32,115,24,1.9);body(960,485,32,115,24,1.9,Math.PI);
      zone(620,505,115,'wind',-1350);
      break;
    case 7:
      pair(50,300,180,150);pair(380,605,190,-220);
      for(const x of [300,940])zone(x,545,82,'lift',680);
      body(620,225,38,95,0,2);
      break;
    case 8:
      wheel(320,355,3,2.1);wheel(920,355,3,-2.1);
      pair(490,315,80,155);pair(90,650,160,-105);
      zone(620,390,64,'boost',1.65);
      break;
    case 9:
      for(const x of [365,875]){
        wheel(x,365,2,x<620?1.8:-1.8);
        zone(x,365,165,'pull',870);
      }
      for(let i=0;i<4;i++)pair(590-i*65,470+i*i*10,-65,(2*i+1)*10);
      break;
    case 10:
      wheel(620,355,4,2.3);
      pair(80,240,190,115);pair(270,355,75,170);pair(590,525,-170,125);
      body(170,500,32,0,85,2);body(1070,500,32,0,85,2,Math.PI);
      zone(620,190,98,'wind',1650);
      for(const x of [365,875])zone(x,590,70,'lift',735);
      break;
  }
  return {rails,bodies,fields};
}
export function position(o:Body,t:number){
  const a=o.speed*t+o.phase,s=Math.sin(a),c=Math.cos(a);
  return {x:o.x+o.ax*s,y:o.y+o.ay*c,vx:o.ax*o.speed*c,vy:-o.ay*o.speed*s};
}
export function wind(level:Level,t:number){
  return level===10?Math.cos(2*t):1;
}
