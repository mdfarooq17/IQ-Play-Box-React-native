import type {ProfileDatabase} from './profileStore';

type Game = {id: string; diamondPrice: number; available: boolean};
type Entry = {source:string; game: string | null; delta: number; time: number};
export type Wallet = {balance: number; history: Entry[]; prices: Map<string, number>};
export const emptyWallet: Wallet = {balance: 0, history: [], prices: new Map()};

export async function initWallet(db: ProfileDatabase) {
  await db.execute(`CREATE TABLE IF NOT EXISTS game_prices (
    game TEXT PRIMARY KEY, price INTEGER NOT NULL CHECK(price >= 0), revision INTEGER NOT NULL
  )`);
  // Each purchase row is also its permanent entitlement. Preview data is isolated.
  await db.execute(`CREATE TABLE IF NOT EXISTS diamond_entries (
    owner TEXT NOT NULL, mode TEXT NOT NULL, source TEXT NOT NULL,
    game TEXT, delta INTEGER NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(owner, mode, source), UNIQUE(owner, mode, game),
    CHECK((game IS NULL AND delta > 0) OR (game IS NOT NULL AND delta <= 0))
  )`);
  await db.execute(`CREATE TRIGGER IF NOT EXISTS remove_player_wallet
    AFTER DELETE ON profiles BEGIN
      DELETE FROM diamond_entries WHERE owner = OLD.id;
    END`);
}

// Called only by a future trusted configuration adapter. Never accept game messages.
export async function cachePrice(db: ProfileDatabase, game: string, price: number, revision: number) {
  if (!game.trim() || !Number.isSafeInteger(price) || price < 0 ||
      !Number.isSafeInteger(revision) || revision < 1) {
    throw new Error('Invalid price update');
  }
  await db.executeBatch([[
    `INSERT INTO game_prices VALUES(?, ?, ?)
     ON CONFLICT(game) DO UPDATE SET price=excluded.price, revision=excluded.revision
     WHERE excluded.revision > game_prices.revision`,
    [game, String(price), String(revision)],
  ]]);
}

export function priceFor(wallet: Wallet, game: Game) {
  return wallet.prices.get(game.id) ?? game.diamondPrice;
}

export function owns(wallet: Wallet, game: Game) {
  return wallet.history.some(entry => entry.game === game.id);
}

type Mode = 'preview' | 'local';
export async function readWallet(db: ProfileDatabase, mode: Mode): Promise<Wallet> {
  const entries = await db.execute(`SELECT source, game, delta, created FROM diamond_entries
    JOIN profiles ON profiles.id = owner WHERE is_active = 1 AND mode = '${mode === 'preview' ? 'preview' : 'local'}'
    ORDER BY diamond_entries.rowid DESC`);
  const history = entries.rows.map(row => ({
    source:String(row.source), game: row.game == null ? null : String(row.game),
    delta: Number(row.delta), time: Number(row.created),
  }));
  const prices = new Map<string, number>();
  for (const row of (await db.execute('SELECT game, price FROM game_prices')).rows) {
    const price = Number(row.price);
    if (Number.isSafeInteger(price) && price >= 0) { prices.set(String(row.game), price); }
  }
  return {history, prices, balance: history.reduce((sum, item) => sum + item.delta, 0)};
}

export async function startPreview(db: ProfileDatabase, owner: string) {
  await db.executeBatch([[
    `INSERT INTO diamond_entries
     SELECT id, 'preview', 'trial', NULL, 30, ? FROM profiles WHERE id=? AND is_active=1
     ON CONFLICT(owner, mode, source) DO NOTHING`, [String(Date.now()), owner],
  ]]);
}

// One conditional INSERT checks the current price and balance under SQLite's write lock.
export async function unlock(db: ProfileDatabase, owner: string, mode: Mode, game: Game, quote: number) {
  if (mode === 'local' && !game.available) { throw new Error('Game unavailable'); }
  if (!game.id || !Number.isSafeInteger(quote) || quote < 0 ||
      !Number.isSafeInteger(game.diamondPrice) || game.diamondPrice < 0) {
    throw new Error('Invalid price');
  }
  const cost = String(quote);
  await db.executeBatch([[
    `INSERT INTO diamond_entries(owner,mode,source,game,delta,created)
     SELECT id, ?, ?, ?, -CAST(? AS INTEGER), ? FROM profiles
     WHERE id=? AND is_active=1
       AND CAST(? AS INTEGER)=COALESCE((SELECT price FROM game_prices WHERE game=?), CAST(? AS INTEGER))
       AND CAST(? AS INTEGER)<=COALESCE((SELECT SUM(delta) FROM diamond_entries WHERE owner=? AND mode=?),0)
     ON CONFLICT DO NOTHING`,
    [mode, 'unlock:' + game.id, game.id, cost, String(Date.now()), owner,
      cost, game.id, String(game.diamondPrice), cost, owner, mode],
  ]]);
  return readWallet(db, mode);
}

export function activityKey(now = new Date()) {
  return ['skills',now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
}

export async function completeActivity(db:ProfileDatabase,owner:string,score:number,now=new Date()) {
  if (!Number.isInteger(score) || score<0 || score>12) {throw new Error('Invalid score');}
  await db.execute('CREATE TABLE IF NOT EXISTS skills(owner TEXT PRIMARY KEY, score INTEGER, completed INTEGER)');
  await db.execute(`CREATE TRIGGER IF NOT EXISTS clear_skills AFTER DELETE ON profiles
    BEGIN DELETE FROM skills WHERE owner=OLD.id; END`);
  await db.executeBatch([
    ['INSERT OR REPLACE INTO skills SELECT id,?,? FROM profiles WHERE id=? AND is_active=1',
      [String(score),String(now.getTime()),owner]],
    [`INSERT INTO diamond_entries SELECT id,'preview',?,NULL,5,? FROM profiles
      WHERE id=? AND is_active=1 ON CONFLICT(owner,mode,source) DO NOTHING`,
      [activityKey(now),String(now.getTime()),owner]],
  ]);
  return readWallet(db,'preview');
}
export async function lastScore(db:ProfileDatabase) {
  await db.execute('CREATE TABLE IF NOT EXISTS skills(owner TEXT PRIMARY KEY, score INTEGER, completed INTEGER)');
  const {rows}=await db.execute('SELECT score FROM skills JOIN profiles ON owner=id WHERE is_active=1');
  return rows.length? Number(rows[0].score):null;
}
