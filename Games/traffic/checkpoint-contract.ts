/**
 * Traffic checkpoint contract; native SQLite keys progress by owner and game.
 */
export type TrafficCheckpoint = {
  version:1; screen:'home'|'game'; level:number; stars:string;
  removed:number[]; lives:number; hints:number; heartAds:number;
  hintAds:number; sound:boolean;
};


// Immutable bounds from the exact deterministic recovered generators.
const trafficCounts = [5,6,7,7,8,9,11,13,15,17,19,19,19,20,20,24,24,25,26,24,28,29,29,30,21,32,33,33,32,26,26,26,27,27,28,28,28,29,29,27,30,29,30,31,31,32,32,28,33,33,29,31,34,35,35,32,34,28,34,25,31,33,27,37,30,32,32,31,32,34,28,29,28,36,38,32,41,31,28,29,35,34,33,28,35,36,34,35,39,40,34,37,30,33,31,33,36,31,31,31];
const int=(n:unknown,min:number,max:number):n is number =>
  Number.isSafeInteger(n) && (n as number)>=min && (n as number)<=max;
const object=(s:unknown):s is Record<string,unknown> =>
  !!s && typeof s==='object' && !Array.isArray(s);
const exact=(s:Record<string,unknown>,keys:string[]) =>
  Object.keys(s).length===keys.length && keys.every(k=>Object.prototype.hasOwnProperty.call(s,k));
const ids=(v:unknown,max:number):v is number[] =>
  Array.isArray(v) && v.length<=max+1 && v.every((x,i)=>int(x,0,max) &&
    (i===0 || x>v[i-1]));

function common(s:Record<string,unknown>,count:number){
  return count===100 && s.version===1 && int(s.level,1,count) &&
    (s.screen==='home'||s.screen==='game') && typeof s.stars==='string' &&
    /^[0-3]{100}$/.test(s.stars) && typeof s.sound==='boolean';
}

export function validTraffic(state:unknown,count:number):state is TrafficCheckpoint{
  if(!object(state)||!exact(state,['version','screen','level','stars','removed','lives','hints','heartAds','hintAds','sound'])||
    !common(state,count)||!ids(state.removed,47)||!int(state.lives,0,3)||
    !int(state.hints,0,3)||!int(state.heartAds,0,2)||!int(state.hintAds,0,2))return false;
  if(state.screen==='game')return state.removed.every(id=>id<trafficCounts[(state.level as number)-1]);
  return (state.removed.length===0 && state.lives===3 && state.hints===3 &&
     state.heartAds===0 && state.hintAds===0);
}
