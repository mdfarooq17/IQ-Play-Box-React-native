import type {ProfileDatabase} from './profileStore';

export type GlowCheckpoint = {level:number; bits:number; moves:number; score:number};
export type ArrowCheckpoint = {unlocked:number; stars:number[]; screen:'home'|'game'; level:number; removed:number[]; life:number; hints:number; restarts:number; vibrate:boolean};
export type Checkpoint = GlowCheckpoint | ArrowCheckpoint;
type TestReward = {kind:'test-reward'; reason:'hint'|'restart'|'revive'};
type Session = {sessionId:string; gameId:string; protocol:string; count:number};

function valid(state: any, gameId:string, count: number): state is Checkpoint {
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
  return (raw: string): 'ready' | 'failed' | TestReward | Checkpoint | null => {
    if (typeof raw !== 'string' || raw.length > 1024) {return null;}
    let msg;
    try {msg = JSON.parse(raw);} catch {return null;}
    if (!msg || msg.gameId !== session.gameId || msg.sessionId !== session.sessionId ||
        msg.protocol !== session.protocol || msg.messageId !== String(last+1)) {return null;}
    if (!last && msg.type === 'GAME_READY') {last++; return 'ready';}
    if (msg.type === 'GAME_ERROR') {last++; return 'failed';}
    if (last && msg.type === 'CHECKPOINT_SAVE' && valid(msg.payload,session.gameId,session.count)) {
      last++;
      return msg.payload;
    }
    if (last && session.gameId==='arrow-escape' && msg.type==='TEST_REWARD_REQUEST' &&
        msg.payload && Object.keys(msg.payload).length===1 && ['hint','restart','revive'].includes(msg.payload.reason)) {
      last++;
      return {kind:'test-reward',reason:msg.payload.reason};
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
