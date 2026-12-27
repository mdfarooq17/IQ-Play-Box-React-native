import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addProfile, selectProfile, renameProfile, removeProfile} from '../profiles.ts';

test('adding a profile selects it', () => {
  const initial = {players: [], activeId: null};
  const next = addProfile(initial, {id: 'a', nickname: '  Alpha  '});
  assert.equal(next.players[0].nickname, 'Alpha');
  assert.equal(next.activeId, 'a');
  assert.equal(initial.players.length, 0);
});

test('switching and renaming profiles preserves other profiles', () => {
  let state = addProfile({players: [], activeId: null}, {id: 'a', nickname: 'Alpha'});
  state = addProfile(state, {id: 'b', nickname: 'Bravo'});
  state = selectProfile(state, 'a');
  state = renameProfile(state, 'b', 'Charlie');
  assert.equal(state.activeId, 'a');
  assert.deepEqual(state.players.map(x => x.nickname), ['Alpha','Charlie']);
});

test('deleting selected profile chooses remaining player', () => {
  let state = addProfile({players: [], activeId: null}, {id: 'a', nickname: 'Alpha'});
  state = addProfile(state, {id: 'b', nickname: 'Bravo'});
  state = removeProfile(state, 'b');
  assert.equal(state.activeId, 'a');
  state = removeProfile(state, 'a');
  assert.equal(state.activeId, null);
});

test('rejects duplicate ids, invalid names and too many players', () => {
  let state = {players: [], activeId: null};
  assert.throws(() => addProfile(state, {id: 'a', nickname: 'X'}));
  const first = addProfile(state, {id: '1', nickname: 'First'});
  assert.throws(() => addProfile(first, {id: '1', nickname: 'Second'}), /ID already exists/);
  for(let i=0;i<8;i++) state = addProfile(state,{id:String(i),nickname:'Player '+i});
  assert.throws(() => addProfile(state, {id: 'x', nickname: 'Player X'}));
  assert.throws(() => selectProfile(state, 'missing'));
  assert.throws(() => renameProfile(state,'missing','Yes'));
});

test('failed edits preserve the selected player and nickname', () => {
  const state = addProfile({players: [], activeId: null}, {id: 'a', nickname: 'Alpha'});
  for (const name of ['   ', ' A ', 'x'.repeat(19)]) {
    assert.throws(() => renameProfile(state, 'a', name), /between 2 and 18/);
  }
  assert.equal(state.activeId, 'a');
  assert.equal(state.players[0].nickname, 'Alpha');
});

import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadProfiles, saveProfiles} from '../profileStore.ts';

function storage(t) {
  const dir = mkdtempSync(join(tmpdir(), 'iq-players-'));
  const file = join(dir, 'players.sqlite');
  let db = new DatabaseSync(file);
  t.after(() => {db.close(); rmSync(dir, {recursive: true});});
  return {
    reopen() {db.close(); db = new DatabaseSync(file);},
    async execute(sql) {return {rows: db.prepare(sql).all()};},
    async executeBatch(commands) {
      db.exec('BEGIN');
      try {
        for (const [sql, args] of commands) db.prepare(sql).run(...args);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

test('players, edits, active player and removals survive disk reopen', async t => {
  const db = storage(t);
  const empty = await loadProfiles(db);
  assert.deepEqual(empty, {players: [], activeId: null});
  let next = addProfile(empty, {id: 'a', nickname: "O'Neil"});
  next = addProfile(next, {id: 'b', nickname: 'Bravo'});
  await saveProfiles(db, next);
  next = selectProfile(renameProfile(next, 'b', 'فاروق'), 'a');
  await saveProfiles(db, next);
  for (const id of ['a', 'b']) {
    db.reopen();
    assert.deepEqual(await loadProfiles(db), next);
    next = removeProfile(next, id);
    await saveProfiles(db, next);
  }
  db.reopen();
  assert.deepEqual(await loadProfiles(db), empty);
});

test('failure after deletion rolls back all player changes', async t => {
  const db = storage(t);
  const first = addProfile(await loadProfiles(db), {id:'a', nickname:'Alpha'});
  await saveProfiles(db, first);
  await assert.rejects(saveProfiles(db, {players:[{id:'b', nickname:null}], activeId:'b'}), /NOT NULL/);
  db.reopen();
  assert.deepEqual(await loadProfiles(db), first);
});

test('damaged selection is reported without erasing rows', async t => {
  const db = storage(t);
  await loadProfiles(db);
  await db.execute("INSERT INTO profiles VALUES ('a','Alpha',0)");
  await assert.rejects(loadProfiles(db), /selection/);
  assert.equal((await db.execute('SELECT * FROM profiles')).rows.length, 1);
});

import {initWallet, readWallet, startPreview, unlock, owns, cachePrice, priceFor} from '../wallet.ts';

const puzzle = {id:'puzzle', diamondPrice:20, available:false};
async function setup(t) {
  const db = storage(t);
  await loadProfiles(db);
  await saveProfiles(db, {players:[{id:'a',nickname:'Alpha'},{id:'b',nickname:'Beta'}],activeId:'a'});
  await initWallet(db);
  await startPreview(db, 'a');
  return db;
}

test('repeat credits and unlocks stay unique after restart, independent of price', async t => {
  const db = await setup(t);
  await startPreview(db, 'a');
  await Promise.all([1,2].map(() => unlock(db, 'a', 'preview', puzzle, 20)));
  await cachePrice(db, puzzle.id, 40, 2);
  await cachePrice(db, puzzle.id, 5, 1);
  await cachePrice(db, puzzle.id, 0, 2);
  db.reopen();
  await initWallet(db);
  const state = await readWallet(db, 'preview');
  assert.equal(state.balance, 10);
  assert.equal(state.history.length, 2);
  assert.equal(priceFor(state, puzzle), 40);
  assert.ok(owns(state, puzzle));
  assert.equal((await readWallet(db, 'local')).balance, 0);
  await assert.rejects(unlock(db,'a','local',puzzle,40), /unavailable/);
});

test('newer price invalidates a quote, prevents overdraft and allows a free unlock', async t => {
  const db = await setup(t);
  for (const bad of [-1, 1.5, NaN, Infinity, '5']) {
    await assert.rejects(cachePrice(db,puzzle.id,bad,1));
  }
  await cachePrice(db,puzzle.id,35,1);
  await unlock(db,'a','preview',puzzle,20);
  const denied = await unlock(db,'a','preview',puzzle,35);
  assert.equal(denied.balance,30);
  assert.equal(owns(denied,puzzle),false);
  await cachePrice(db,puzzle.id,0,2);
  const free = await unlock(db,'a','preview',puzzle,0);
  assert.ok(owns(free,puzzle));
  assert.equal(free.balance,30);
});

test('inactive player cannot spend, deletion removes only their entries', async t => {
  const db = await setup(t);
  const both = selectProfile(await loadProfiles(db),'b');
  await saveProfiles(db,both);
  assert.equal((await readWallet(db,'preview')).balance,0);
  await startPreview(db,'b');
  await unlock(db,'a','preview',puzzle,20);
  await unlock(db,'b','preview',puzzle,20);
  await saveProfiles(db,removeProfile(both,'b'));
  assert.equal((await readWallet(db,'preview')).balance,30);
  assert.equal((await db.execute('SELECT * FROM diamond_entries')).rows.length,1);
});

test('aborted purchase leaves neither a debit nor an unlock', async t => {
  const db = await setup(t);
  await db.execute("CREATE TRIGGER fail BEFORE INSERT ON diamond_entries BEGIN SELECT RAISE(ABORT,'failure'); END");
  await assert.rejects(unlock(db,'a','preview',puzzle,20),/failure/);
  const state = await readWallet(db,'preview');
  assert.equal(state.balance,30);
  assert.equal(owns(state,puzzle),false);
});
