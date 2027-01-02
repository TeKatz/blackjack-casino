import type {WorkGesture} from './workshop';

type XY = readonly [number,number];
type Surface = {clean:XY[]; repair:XY[]; examine:XY[]; width:number};
const brass:Surface = {clean:[[.88,.24],[.69,.33],[.57,.41],[.45,.57],[.32,.76],[.18,.78]],
  repair:[[.23,.71],[.34,.63],[.49,.53],[.57,.4]],examine:[[.59,.39],[.44,.57],[.32,.73]],width:.18};
const silver:Surface = {clean:[[.24,.43],[.25,.63],[.44,.65],[.48,.43],[.62,.45],[.71,.64],[.83,.59]],
  repair:[[.26,.55],[.3,.62],[.49,.66],[.68,.62],[.78,.54]],examine:[[.36,.27],[.51,.41],[.66,.62]],width:.15};

export const surfaces:Surface[]=[
  brass,
  {clean:[[.23,.48],[.31,.33],[.49,.28],[.63,.42],[.58,.58],[.66,.71],[.82,.6]],
    repair:[[.57,.41],[.65,.53],[.73,.66],[.84,.62]],examine:[[.29,.46],[.48,.32],[.62,.52]],width:.14},
  {clean:[[.64,.27],[.54,.4],[.35,.47],[.27,.65],[.48,.77],[.65,.67],[.72,.51]],
    repair:[[.26,.66],[.36,.77],[.56,.8],[.74,.68]],examine:[[.42,.38],[.52,.53],[.57,.64]],width:.14},
  silver,
  {clean:[[.17,.44],[.32,.47],[.48,.52],[.63,.6],[.82,.63],[.76,.73],[.57,.73],[.4,.67],[.24,.61]],
    repair:[[.17,.63],[.35,.71],[.56,.76],[.77,.75]],examine:[[.28,.44],[.51,.5],[.67,.61]],width:.14},
  {clean:[[.28,.19],[.47,.29],[.74,.25],[.62,.4],[.38,.47],[.52,.55],[.5,.67],[.38,.84],[.71,.86]],
    repair:[[.32,.26],[.48,.3],[.71,.26],[.68,.4],[.6,.49]],examine:[[.59,.29],[.48,.52],[.64,.81]],width:.14},
];

export function materialSurface(kind:number) {
  return surfaces[kind]??surfaces[[1,2,1,2,3,3,5,1,4,2][kind-6]];
}

export function route(kind:number,action:WorkGesture['action']) {
  const item=materialSurface(kind);
  if(action==='brush')return {points:item.clean,width:item.width,duration:kind===4?1250:1030};
  if(action==='cloth')return {points:item.repair,width:item.width*.85,duration:kind===5?1160:960};
  if(action==='inspect')return {points:item.examine,width:item.width,duration:920};
  return {points:[[.33,.46],[.36,.58],[.36,.66],[.36,.66],[.35,.53]] as XY[],width:.16,duration:1120};
}

export function routePoint(points:readonly XY[],progress:number) {
  const segment=Math.min(points.length-2,Math.floor(progress*(points.length-1)));
  const t=progress*(points.length-1)-segment;
  const [x,y]=points[segment],[nextX,nextY]=points[segment+1];
  return {x:x+(nextX-x)*t,y:y+(nextY-y)*t,angle:Math.atan2(nextY-y,nextX-x),segment};
}
