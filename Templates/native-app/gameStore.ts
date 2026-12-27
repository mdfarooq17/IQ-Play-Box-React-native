import type {ProfileDatabase} from './profileStore';

export type Checkpoint = {level:number; bits:number; moves:number; score:number};
type Session = {sessionId:string; gameId:string; protocol:string; count:number};

function valid(state: any, count: number): state is Checkpoint {
  return state && Object.keys(state).length === 4 &&
    [state.level,state.bits,state.moves,state.score].every(n => Number.isSafeInteger(n) && n >= 0) &&
    state.level < count && state.bits <= 511 && state.moves <= 1000000 && state.score <= count * 100;
}

export function receiver(session: Session) {
  let last = 0;
  return (raw: string): 'ready' | 'failed' | Checkpoint | null => {
    if (typeof raw !== 'string' || raw.length > 1024) {return null;}
    let msg;
    try {msg = JSON.parse(raw);} catch {return null;}
    if (!msg || msg.gameId !== session.gameId || msg.sessionId !== session.sessionId ||
        msg.protocol !== session.protocol || msg.messageId !== String(last+1)) {return null;}
    if (!last && msg.type === 'GAME_READY') {last++; return 'ready';}
    if (msg.type === 'GAME_ERROR') {last++; return 'failed';}
    if (last && msg.type === 'CHECKPOINT_SAVE' && valid(msg.payload,session.count)) {
      last++;
      return msg.payload;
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
  if (!valid(state,count)) {throw new Error('Invalid checkpoint');}
  return state as Checkpoint;
}

export async function saveGame(db: ProfileDatabase, owner:string, gameId:string, state:Checkpoint) {
  await db.executeBatch([[
    `INSERT INTO game_progress SELECT id,?,? FROM profiles WHERE id=? AND is_active=1
     ON CONFLICT(owner,game) DO UPDATE SET checkpoint=excluded.checkpoint`,
    [gameId,JSON.stringify(state),owner],
  ]]);
}
