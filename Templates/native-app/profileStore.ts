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
  const {rows} = await db.execute('SELECT id, nickname, is_active FROM profiles ORDER BY rowid');
  const active = rows.filter(row => row.is_active === 1);
  if (rows.length > 8 || active.length !== (rows.length ? 1 : 0)) {
    throw new Error('Invalid saved player selection');
  }
  const players = rows.map(({id, nickname}) => {
    if (typeof id !== 'string' || !id || typeof nickname !== 'string' || !nickname.trim()) {
      throw new Error('Invalid saved player');
    }
    return {id, nickname};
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
    [ids.length ? 'DELETE FROM profiles WHERE id NOT IN (' + ids.map(() => '?').join(',') + ')' : 'DELETE FROM profiles', ids],
  ];
  for (const player of next.players) {
    commands.push([
      `INSERT INTO profiles(id, nickname, is_active) VALUES(?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET nickname=excluded.nickname, is_active=excluded.is_active`,
      [player.id, player.nickname, player.id === next.activeId ? '1' : '0'],
    ]);
  }
  await db.executeBatch(commands);
}
