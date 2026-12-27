import type {ProfileDatabase} from './profileStore';

export async function favorites(db: ProfileDatabase) {
  await db.execute('CREATE TABLE IF NOT EXISTS favorites(owner TEXT,game TEXT,PRIMARY KEY(owner,game))');
  await db.execute(`CREATE TRIGGER IF NOT EXISTS clear_favorites AFTER DELETE ON profiles
    BEGIN DELETE FROM favorites WHERE owner=OLD.id; END`);
  const {rows} = await db.execute(`SELECT game FROM favorites JOIN profiles ON id=owner
    WHERE is_active=1 ORDER BY favorites.rowid DESC`);
  return rows.map(row => String(row.game));
}

export async function markFavorite(db:ProfileDatabase,owner:string,game:string,add:boolean) {
  await db.executeBatch([add
    ? ['INSERT OR IGNORE INTO favorites SELECT id,? FROM profiles WHERE id=? AND is_active=1',[game,owner]]
    : ['DELETE FROM favorites WHERE game=? AND owner=? AND owner IN (SELECT id FROM profiles WHERE is_active=1)',[game,owner]]]);
  return favorites(db);
}
