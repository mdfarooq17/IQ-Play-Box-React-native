import type {ProfileDatabase} from './profileStore';

export type GlowCheckpoint = {level:number; bits:number; moves:number; score:number};
export type ArrowCheckpoint = {unlocked:number; stars:number[]; screen:'home'|'game'; level:number; removed:number[]; life:number; hints:number; restarts:number; vibrate:boolean};
export type ArrowbudCheckpoint = {top:number;stars:number[];sfx:boolean;music:boolean;buzz:boolean;screen:'home'|'map'|'game';level:number;removed:string;hearts:number;hints:number;usedLife:boolean;usedHint:boolean;elapsed:number;rotation:number[];zoom:number};
export type CandyCheckpoint = {version:1;screen:'map'|'play'|'won'|'lost';level:number;stars:string;scores:number[];board:string;remaining:number[];moves:number;score:number;revives:0|1};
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

export type Checkpoint = GlowCheckpoint | ArrowCheckpoint | ArrowbudCheckpoint | CandyCheckpoint | TrafficCheckpoint;
// Immutable lengths of the 40 versioned offline boards (verified against levels.json in tests).
const arrowbudCounts = [10, 18, 24, 48, 66, 90, 119, 115, 171, 129, 167, 137, 120, 128, 156, 134, 172, 115, 130, 109, 277, 164, 262, 167, 181, 206, 288, 183, 248, 177, 209, 248, 295, 228, 245, 303, 305, 301, 283, 365];

type TestReward = {kind:'test-reward'; reason:'hint'|'restart'|'revive'};
type HostStateAck = {kind:'host-state-ack'; paused:boolean; hostMessageId:string};
type Session = {sessionId:string; gameId:string; protocol:string; count:number; testRewards?:boolean; lifecycleAck?:boolean};

// Data derived from Candy Pop's 100 original level configurations (tested against levels.json).
// [initial moves, color count, row-major original layout, goal caps, frost-goal index]
const candyRules:ReadonlyArray<readonly [number, number, string, readonly number[], number]> = [
  [26,4,"1111111111111111111111111111111111111111111111111",[15],-1],
  [26,4,"1111111111111111212111112111112121111111111111111",[5],0],
  [26,4,"1111111111111111111111111111111111111111111111111",[14],-1],
  [26,4,"1111111111111111212111110111112121111111111111111",[4],0],
  [26,4,"1110111111111111111111111111111111111111111110111",[15],-1],
  [26,4,"1111111111111111212111112111112121111111111111111",[5],0],
  [26,4,"0111110111111111111111111111111111111111110111110",[16],-1],
  [26,4,"0111110111111111212111112111112121111111111111111",[5],0],
  [26,5,"0011100011111011111111111111111111101111100011100",[16,11],-1],
  [26,5,"1111111111111111212111110111112121111111111111111",[4],0],
  [25,5,"1110111111111111111111111111111111111111111110111",[17],-1],
  [25,5,"1111111111211111222111222221112221111121111111111",[13,12],0],
  [25,5,"0111110111111111111111111111111111111111110111110",[17],-1],
  [25,5,"0111110111111111212111112111112121111111111111111",[5],0],
  [25,5,"0011100011211011121111222221111211101121100011100",[18,13],-1],
  [25,5,"1111111111111111212111110111112121111111111111111",[4],0],
  [25,5,"1110111111111111111111111111111111111111111110111",[19],-1],
  [25,5,"1111111111211111222111222221112221111121111111111",[13,13],0],
  [25,5,"0111110111111111111111111111111111111111110111110",[19],-1],
  [25,5,"0111110111111111212111112111112121111111111111111",[5],0],
  [24,5,"0011100011211011121111222221111211101121100011100",[20,14],-1],
  [24,5,"1111111111111111222111120211112221111111111111111",[8],0],
  [24,5,"1110111111111111111111111111111111111111111110111",[20],-1],
  [24,5,"1111111111211111222111222221112221111121111111111",[13,14],0],
  [24,5,"0111110111111111111111111111111111111111110111110",[21],-1],
  [24,5,"0111110111111111222111122211112221111111111111111",[9],0],
  [24,5,"0011100011211011121111222221111211101121100011100",[22,15],-1],
  [24,5,"1111111111111111222111120211112221111111111111111",[8],0],
  [24,5,"1110111111111111111111111111111111111111111110111",[22],-1],
  [24,5,"1111111111211111222111222221112221111121111111111",[13,16],0],
  [23,6,"0111110111111111111111111111111111111111110111110",[23],-1],
  [23,6,"0111110111111111222111122211112221111111111111111",[9],0],
  [23,6,"0011100011211011121111222221111211101121100011100",[23,16],-1],
  [23,6,"1111111111111111222111120211112221111111111111111",[8],0],
  [23,6,"1110111111111111111111111111111111111111111110111",[24],-1],
  [23,6,"1111111111211111223111223221113221111121111111111",[16,17],0],
  [23,6,"0111110111111111111111111111111111111111110111110",[25],-1],
  [23,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [23,6,"0011100011211011121111223221111211101121100011100",[25,17],-1],
  [23,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [22,6,"1110111111111111111111111111111111111111111110111",[26],-1],
  [22,6,"1111111111211111223111223221113221111121111111111",[16,18],0],
  [22,6,"0111110111111111111111111111111111111111110111110",[26],-1],
  [22,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [22,6,"0011100011211011121111223221111211101121100011100",[27,19],-1],
  [22,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [22,6,"1110111111111111111111111111111111111111111110111",[28],-1],
  [22,6,"1111111111211111223111223221113221111121111111111",[16,19],0],
  [22,6,"0111110111111111111111111111111111111111110111110",[28],-1],
  [22,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [21,6,"0011100011211011121111223221111211101121100011100",[29,20],-1],
  [21,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [21,6,"1110111111111111111111111111111111111111111110111",[29],-1],
  [21,6,"1111111111211111223111223221113221111121111111111",[16,20],0],
  [21,6,"0111110111111111111111111111111111111111110111110",[30],-1],
  [21,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [21,6,"0011100011211011121111223221111211101121100011100",[31,21],-1],
  [21,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [21,6,"1110111111111111111111111111111111111111111110111",[31],-1],
  [21,6,"1111111111211111223111223221113221111121111111111",[16,22],0],
  [20,6,"0111110111111111111111111111111111111111110111110",[32],-1],
  [20,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [20,6,"0011100011211011121111223221111211101121100011100",[32,22],-1],
  [20,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [20,6,"1110111111111111111111111111111111111111111110111",[33],-1],
  [20,6,"1111111111211111223111223221113221111121111111111",[16,23],0],
  [20,6,"0111110111111111111111111111111111111111110111110",[34],-1],
  [20,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [20,6,"0011100011211011121111223221111211101121100011100",[34,23],-1],
  [20,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [19,6,"1110111111111111111111111111111111111111111110111",[35],-1],
  [19,6,"1111111111211111223111223221113221111121111111111",[16,24],0],
  [19,6,"0111110111111111111111111111111111111111110111110",[35],-1],
  [19,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [19,6,"0011100011211011121111223221111211101121100011100",[36,25],-1],
  [19,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [19,6,"1110111111111111111111111111111111111111111110111",[37],-1],
  [19,6,"1111111111211111223111223221113221111121111111111",[16,25],0],
  [19,6,"0111110111111111111111111111111111111111110111110",[37],-1],
  [19,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [18,6,"0011100011211011121111223221111211101121100011100",[38,26],-1],
  [18,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [18,6,"1110111111111111111111111111111111111111111110111",[38],-1],
  [18,6,"1111111111211111223111223221113221111121111111111",[16,26],0],
  [18,6,"0111110111111111111111111111111111111111110111110",[39],-1],
  [18,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [18,6,"0011100011211011121111223221111211101121100011100",[40,27],-1],
  [18,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [18,6,"1110111111111111111111111111111111111111111110111",[40],-1],
  [18,6,"1111111111211111223111223221113221111121111111111",[16,28],0],
  [17,6,"0111110111111111111111111111111111111111110111110",[40],-1],
  [17,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [17,6,"0011100011211011121111223221111211101121100011100",[40,28],-1],
  [17,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [17,6,"1110111111111111111111111111111111111111111110111",[40],-1],
  [17,6,"1111111111211111223111223221113221111121111111111",[16,29],0],
  [17,6,"0111110111111111111111111111111111111111110111110",[40],-1],
  [17,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [17,6,"0011100011211011121111223221111211101121100011100",[40,29],-1],
  [17,6,"1111111111111111223111120211113221111111111111111",[10],0]
];
const candyCodes='012345ABCDEFGHIJKLMNOPQR';
function validCandy(state:any,count:number):state is CandyCheckpoint {
  const integer=(n:any,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  if(!state||count!==100||Object.keys(state).length!==10||state.version!==1||
     !['map','play','won','lost'].includes(state.screen)||
     !integer(state.level,1,count)||typeof state.stars!=='string'||!/^[0-3]{100}$/.test(state.stars)||
     !Array.isArray(state.scores)||state.scores.length!==count||
     !state.scores.every((n:any)=>integer(n,0,10000000))||
     !integer(state.score,0,10000000)||!integer(state.revives,0,1)||
     typeof state.board!=='string'||!Array.isArray(state.remaining))return false;
  if(state.screen==='map')return state.board===''&&state.remaining.length===0&&state.moves===0&&state.score===0&&state.revives===0;
  const [moveCap,colors,layout,goalCaps,frostGoal]=candyRules[state.level-1];
  if(!integer(state.moves,0,moveCap)||state.board.length!==49||!/^[0-5A-RxX_]{49}$/.test(state.board)||
     state.remaining.length!==goalCaps.length||
     !state.remaining.every((n:any,i:number)=>integer(n,0,goalCaps[i])))return false;
  let frost=0;
  for(let i=0;i<49;i++){
    const code=state.board[i],tile=Number(layout[i]);
    if(tile===0){if(code!=='_')return false;continue;}
    if(code==='_')return false;
    if(code==='x'||code==='X'){
      const layers=code==='x'?1:2;
      if(layers>tile-1)return false;
      frost+=layers;
    }else{
      const index=candyCodes.indexOf(code);
      if(index<0||index%6>=colors)return false;
    }
  }
  if(frostGoal>=0&&state.remaining[frostGoal]!==frost)return false;
  const won=state.remaining.every((n:number)=>n===0);
  if(state.screen==='won')return won&&state.scores[state.level-1]>=state.score&&Number(state.stars[state.level-1])>=1;
  return !won&&(state.screen==='lost'?state.moves===0:state.moves>0);
}

function valid(state: any, gameId:string, count: number): state is Checkpoint {
  if(gameId==='traffic') return validTraffic(state,count);
  if(gameId==='candy-pop') return validCandy(state,count);
  if (gameId === 'arrowbud') {
    const integer=(n:any,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
    if(!state||Object.keys(state).length!==15||count!==40||!integer(state.top,1,count)||!integer(state.level,1,count)||
       !Array.isArray(state.stars)||state.stars.length!==count||!state.stars.every((n:any)=>integer(n,0,3))||
       !['home','map','game'].includes(state.screen)||typeof state.removed!=='string'||
       !integer(state.hearts,0,3)||!integer(state.hints,0,3)||!integer(state.elapsed,0,86400000)||
       ![state.sfx,state.music,state.buzz,state.usedLife,state.usedHint].every(v=>typeof v==='boolean')||
       !Array.isArray(state.rotation)||state.rotation.length!==4||!state.rotation.every((n:any)=>Number.isFinite(n)&&Math.abs(n)<=1.001)||
       Math.abs(state.rotation.reduce((sum:number,n:number)=>sum+n*n,0)-1)>.01||
       !Number.isFinite(state.zoom)||state.zoom<.45||state.zoom>1.3) return false;
    if(state.screen!=='game') return state.removed==='';
    const cells=arrowbudCounts[state.level-1];
    return state.removed.length===Math.ceil(cells/4)&&/^[0-9a-f]+$/.test(state.removed)&&
      (!(cells%4)||parseInt(state.removed.at(-1),16)<(1<<(cells%4)));
  }
  if (gameId === 'arrow-escape') {
    const integer=(n:any,min:number,max:number) => Number.isSafeInteger(n)&&n>=min&&n<=max;
    return !!state && Object.keys(state).length===9 && integer(state.unlocked,1,count) &&
      Array.isArray(state.stars)&&state.stars.length===count&&state.stars.every((n:any)=>integer(n,0,3)) &&
      ['home','game'].includes(state.screen) && integer(state.level,1,state.unlocked) &&
      Array.isArray(state.removed)&&state.removed.length<=44&&new Set(state.removed).size===state.removed.length &&
      state.removed.every((n:any)=>integer(n,0,43)) &&
      integer(state.life,0,3)&&integer(state.hints,0,5)&&integer(state.restarts,0,2)&&typeof state.vibrate==='boolean';
  }
  if (gameId !== 'glow-grid') return false;
  return state && Object.keys(state).length === 4 &&
    [state.level,state.bits,state.moves,state.score].every(n => Number.isSafeInteger(n) && n >= 0) &&
    state.level < count && state.bits <= 511 && state.moves <= 1000000 && state.score <= count * 100;
}

export function receiver(session: Session) {
  let last = 0;
  let candyState:CandyCheckpoint|null=null;
  let trafficState:TrafficCheckpoint|null=null;
  return (raw: string): 'ready' | 'failed' | TestReward | HostStateAck | Checkpoint | null => {
    if (typeof raw !== 'string' || raw.length > (session.gameId==='candy-pop'?2048:1024)) {return null;}
    let msg;
    try {msg = JSON.parse(raw);} catch {return null;}
    if (!msg || msg.gameId !== session.gameId || msg.sessionId !== session.sessionId ||
        msg.protocol !== session.protocol || msg.messageId !== String(last+1)) {return null;}
    if (!last && msg.type === 'GAME_READY') {last++; return 'ready';}
    if (msg.type === 'GAME_ERROR') {last++; return 'failed';}
    if(last&&session.lifecycleAck===true&&session.gameId==='traffic'&&msg.type==='HOST_STATE_ACK'&&
       msg.payload&&Object.keys(msg.payload).length===2&&typeof msg.payload.paused==='boolean'&&
       typeof msg.payload.hostMessageId==='string'&&/^[1-9]\d{0,8}$/.test(msg.payload.hostMessageId)){
      last++;return {kind:'host-state-ack',paused:msg.payload.paused,hostMessageId:msg.payload.hostMessageId};
    }
    if (last && msg.type === 'CHECKPOINT_SAVE' && valid(msg.payload,session.gameId,session.count)) {
      last++;
      if(session.gameId==='candy-pop') candyState=msg.payload as CandyCheckpoint;
      if(session.gameId==='traffic') trafficState=msg.payload as TrafficCheckpoint;
      return msg.payload;
    }
    if(last&&msg.type==='TEST_REWARD_REQUEST'&&msg.payload&&Object.keys(msg.payload).length===1){
      const reason=msg.payload.reason;
      const arrowReward=['arrow-escape','arrowbud'].includes(session.gameId)&&['hint','restart','revive'].includes(reason);
      // Candy's explicit QA-only dialog is offered only after a verified lost board.
      // It is not an ad request, production ad entitlement or currency award.
      const candyReward=session.gameId==='candy-pop'&&session.testRewards===true&&
        reason==='revive'&&candyState?.screen==='lost'&&candyState.revives===0;
      const trafficReward=session.gameId==='traffic'&&session.testRewards===true&&trafficState?.screen==='game'&&
        ((reason==='revive'&&trafficState.lives===0&&trafficState.heartAds<2)||(reason==='hint'&&trafficState.hints===0&&trafficState.hintAds<2));
if(arrowReward||candyReward||trafficReward){last++;return {kind:'test-reward',reason};}
    }
    return null;
  };
}

export async function restoreGame(db: ProfileDatabase, gameId:string, count:number) {
  await db.execute(`CREATE TABLE IF NOT EXISTS game_progress (
    owner TEXT NOT NULL, game TEXT NOT NULL, checkpoint TEXT NOT NULL,
    PRIMARY KEY(owner,game))`);
  await db.execute(`CREATE TRIGGER IF NOT EXISTS remove_game_progress AFTER DELETE ON profiles
    BEGIN DELETE FROM game_progress WHERE owner=OLD.id; END`);
  const {rows} = await db.execute(`SELECT game,checkpoint FROM game_progress
    JOIN profiles ON owner=profiles.id WHERE is_active=1`);
  const row = rows.find(item => item.game === gameId);
  if (!row) {return null;}
  const state = JSON.parse(String(row.checkpoint));
  if (!valid(state,gameId,count)) {throw new Error('Invalid checkpoint');}
  return state as Checkpoint;
}

export async function saveGame(db: ProfileDatabase, owner:string, gameId:string, state:Checkpoint) {
  await db.executeBatch([[
    `INSERT INTO game_progress SELECT id,?,? FROM profiles WHERE id=? AND is_active=1
     ON CONFLICT(owner,game) DO UPDATE SET checkpoint=excluded.checkpoint`,
    [gameId,JSON.stringify(state),owner],
  ]]);
}
