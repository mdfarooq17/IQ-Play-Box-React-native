import type {PlayerProfiles} from './profiles';

type Command = [string, string[]];
export interface ProfileDatabase {
  execute(sql: string): Promise<{rows: readonly Record<string, unknown>[]}>;
  executeBatch(commands: Command[]): Promise<unknown>;
}

export async function loadProfiles(db: ProfileDatabase): Promise<PlayerProfiles> {
  await db.execute(`CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY NOT NULL,
    nickname TEXT NOT NULL,
    is_active INTEGER NOT NULL CHECK(is_active IN (0,1))
  )`);
  await db.execute('CREATE TABLE IF NOT EXISTS player_details(owner TEXT PRIMARY KEY, age TEXT, avatar TEXT)');
  await db.execute('CREATE TABLE IF NOT EXISTS picker(flag INTEGER PRIMARY KEY)');
  await db.execute(`CREATE TRIGGER IF NOT EXISTS clear_player_details AFTER DELETE ON profiles
    BEGIN DELETE FROM player_details WHERE owner=OLD.id; END`);
  const {rows} = await db.execute('SELECT id,nickname,is_active,age,avatar FROM profiles LEFT JOIN player_details ON owner=id ORDER BY profiles.rowid');
  const active = rows.filter(row => row.is_active === 1);
  if (rows.length > 8 || active.length !== (rows.length ? 1 : 0)) {
    throw new Error('Invalid saved player selection');
  }
  const players = rows.map(({id, nickname, age, avatar}) => {
    if (typeof id !== 'string' || !id || typeof nickname !== 'string' || !nickname.trim()) {
      throw new Error('Invalid saved player');
    }
    return typeof age === 'string' && typeof avatar === 'string' ? {id,nickname,age,avatar} : {id,nickname};
  });
  return {players, activeId: players.find(p => p.id === active[0]?.id)?.id ?? null};
}

// A native batch commits the selection and player changes together.
export async function saveProfiles(db: ProfileDatabase, next: PlayerProfiles) {
  if (next.players.length > 8 || (next.players.length
    ? !next.players.some(p => p.id === next.activeId)
    : next.activeId !== null)) {
    throw new Error('Invalid player selection');
  }
  const ids = next.players.map(p => p.id);
  const commands: Command[] = [
    ['DELETE FROM picker',[]],
    [ids.length ? 'DELETE FROM profiles WHERE id NOT IN (' + ids.map(() => '?').join(',') + ')' : 'DELETE FROM profiles', ids],
  ];
  for (const player of next.players) {
    commands.push([
      `INSERT INTO profiles(id, nickname, is_active) VALUES(?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET nickname=excluded.nickname, is_active=excluded.is_active`,
      [player.id, player.nickname, player.id === next.activeId ? '1' : '0'],
    ]);
    if (player.age && player.avatar) {
      commands.push(['INSERT OR REPLACE INTO player_details VALUES(?,?,?)',[player.id,player.age,player.avatar]]);
    }
  }
  await db.executeBatch(commands);
}

export async function loggedOut(db:ProfileDatabase) {
  return (await db.execute('SELECT flag FROM picker')).rows.length>0;
}

export async function logout(db:ProfileDatabase) {
  await db.execute('INSERT OR IGNORE INTO picker VALUES(1)');
}
