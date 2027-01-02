/** Candidate host validator; copy into the shared native gameStore on integration. */
export type BubbleCheckpoint = {
  version:1; screen:'home'|'game'; level:number; best:number[]; completed:number;
  cells:string; shots:number; next:number; removed:number; combo:number;
  lostLine:boolean; flight:[number,number]|null; haptic:boolean;
};
const keys=['version','screen','level','best','completed','cells','shots','next','removed','combo','lostLine','flight','haptic'];
const int=(v:unknown,min:number,max:number):v is number=>
  Number.isSafeInteger(v)&&(v as number)>=min&&(v as number)<=max;
const initialCount=[26,26,34,34,43,43,51,51];

export function validBubble(state:unknown,count:number):state is BubbleCheckpoint{
  if(count!==8||!state||typeof state!=='object'||Array.isArray(state))return false;
  const s=state as Record<string,unknown>;
  if(Object.keys(s).length!==keys.length||!keys.every(k=>Object.prototype.hasOwnProperty.call(s,k))||
    s.version!==1||(s.screen!=='home'&&s.screen!=='game')||!int(s.level,1,8)||
    !Array.isArray(s.best)||s.best.length!==8||!s.best.every(n=>int(n,0,1245)&&n%15===0)||
    !int(s.completed,0,255)||typeof s.cells!=='string'||s.cells.length>297||
    !int(s.shots,0,24+s.level)||!int(s.next,0,s.level<4?3:4)||
    !int(s.removed,0,83)||!int(s.combo,0,s.removed)||
    typeof s.lostLine!=='boolean'||typeof s.haptic!=='boolean')return false;
  if(s.screen==='home')return s.cells===''&&s.shots===0&&s.next===0&&s.removed===0&&s.combo===0&&!s.lostLine&&s.flight===null;
  if(!/^(?:[0-9a-z]{2}[0-4])*$/.test(s.cells))return false;
  const ids=new Set<number>();
  for(let i=0;i<s.cells.length;i+=3){
    const id=parseInt(s.cells.slice(i,i+2),36),color=Number(s.cells[i+2]);
    if(!int(id,0,98)||ids.has(id)||(Math.floor(id/9)%2===1&&id%9===8)||
      !int(color,0,s.level<4?3:4))return false;
    ids.add(id);
  }
  if(s.flight!==null){
    if(!Array.isArray(s.flight)||s.flight.length!==2||
      !s.flight.every(v=>typeof v==='number'&&Number.isFinite(v))||s.flight[0]<-1||s.flight[0]>1||
      s.flight[1]>=0||s.flight[1]<-1||Math.abs(Math.hypot(s.flight[0],s.flight[1])-1)>1e-6||
      s.lostLine||ids.size===0||s.shots>=24+s.level)return false;
  }
  const total=initialCount[s.level-1]+24+s.level-s.shots;
  const represented=ids.size+s.removed+(s.flight===null?0:1);
  // A fully blocked landing consumes a shot without creating a cell.
  const validCount=represented===total||(s.flight===null&&s.lostLine&&represented===total-1);
  if(!validCount)return false;
  if(!s.lostLine&&[...ids].some(id=>Math.floor(id/9)===10))return false;
  return true;
}
