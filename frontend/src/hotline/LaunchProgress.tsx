export function LaunchProgress({duration}:{duration:number}){
 return <div className="mh-segment-progress" role="progressbar" aria-label="Loading">{Array.from({length:12},(_,i)=><span key={i} style={{animationDelay:duration*i/12+'ms'}}/>)}</div>;
}
