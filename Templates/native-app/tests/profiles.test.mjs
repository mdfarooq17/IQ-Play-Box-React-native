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

import {receiver,restoreGame,saveGame} from '../gameStore.ts';

test('bridge rejects stale, malformed, oversized and privileged requests', () => {
  const session = {sessionId:'one',gameId:'glow-grid',protocol:'iqplaybox-game/1',count:12};
  const receive = receiver(session);
  const ready = {...session,type:'GAME_READY',messageId:'1'};
  assert.equal(receive('bad json'),null);
  assert.equal(receive(JSON.stringify({...ready,sessionId:'old'})),null);
  assert.equal(receive(JSON.stringify(ready)),'ready');
  assert.equal(receive(JSON.stringify(ready)),null);
  const payload = {level:0,score:0,bits:41,moves:1};
  const msg = {...session,type:'CHECKPOINT_SAVE',messageId:'2',payload};
  for (const patch of [{gameId:'other'},{type:'ADD_DIAMONDS'},{padding:'x'.repeat(1100)},
    {payload:{...payload,level:12}},{payload:{...payload,bits:512}},{messageId:'9'}]) {
    assert.equal(receive(JSON.stringify({...msg,...patch})),null);
  }
  assert.deepEqual(receive(JSON.stringify(msg)),payload);
  assert.equal(receive(JSON.stringify(msg)),null);
});

test('game saves survive reopen and remain isolated across profiles and deletion', async t => {
  const db = await setup(t);
  const read = () => restoreGame(db,'glow-grid',12);
  const state = {level:2,score:200,bits:511,moves:2};
  assert.equal(await read(),null);
  await saveGame(db,'a','glow-grid',state);
  db.reopen();
  assert.deepEqual(await read(),state);
  const both = selectProfile(await loadProfiles(db),'b');
  await saveProfiles(db,both);
  assert.equal(await read(),null);
  await saveGame(db,'a','glow-grid',{...state,score:0});
  await saveProfiles(db,selectProfile(both,'a'));
  assert.deepEqual(await read(),state);
  await saveProfiles(db,removeProfile(both,'a'));
  assert.equal((await db.execute('SELECT * FROM game_progress')).rows.length,0);
});

import {favorites,markFavorite} from '../favorites.ts';
test('favorites persist per player, can be removed and clear on deletion',async t=>{
  const db=await setup(t);
  assert.deepEqual(await favorites(db),[]);
  await markFavorite(db,'a','memory',true);
  await markFavorite(db,'a','memory',true);
  db.reopen();
  assert.deepEqual(await favorites(db),['memory']);
  const both=selectProfile(await loadProfiles(db),'b');
  await saveProfiles(db,both);
  assert.deepEqual(await favorites(db),[]);
  await markFavorite(db,'b','maze',true);
  assert.deepEqual(await markFavorite(db,'b','maze',false),[]);
  await saveProfiles(db,removeProfile(both,'a'));
  assert.equal((await db.execute('SELECT * FROM favorites')).rows.length,0);
});

import {loggedOut,logout} from '../profileStore.ts';
import {completeActivity,lastScore} from '../wallet.ts';
import {questions,ages} from '../quiz.ts';

test('existing roster gains player details and persists logout until selection',async t=>{
  const db=storage(t);
  await db.execute('CREATE TABLE profiles(id TEXT PRIMARY KEY,nickname TEXT,is_active INTEGER)');
  await db.execute("INSERT INTO profiles VALUES('a','Ali',1)");
  const state=await loadProfiles(db);
  assert.equal(state.players[0].nickname,'Ali');
  Object.assign(state.players[0],{avatar:'heart',age:'6-8'});
  await saveProfiles(db,state);
  await logout(db);
  db.reopen();
  assert.equal(await loggedOut(db),true);
  assert.deepEqual(await loadProfiles(db),state);
  await saveProfiles(db,state);
  assert.equal(await loggedOut(db),false);
  await saveProfiles(db,removeProfile(state,'a'));
  assert.equal((await db.execute('SELECT * FROM player_details')).rows.length,0);
});

test('each age group has twelve questions with one matching answer',()=>{
  for(const age of ages) {
    const list=questions(age);
    assert.equal(list.length,12);
    for(const q of list){
      assert.equal(new Set(q.choices).size,3);
      assert.ok(q.choices.includes(q.correct));
    }
  }
});

test('skills credit once per player per local day, practice updates latest score',async t=>{
  const db=await setup(t);
  const day=new Date(2026,11,28,10);
  await completeActivity(db,'a',8,day);
  assert.equal((await completeActivity(db,'a',11,day)).balance,35);
  db.reopen();
  assert.equal(await lastScore(db),11);
  await assert.rejects(completeActivity(db,'a',13,day));
  assert.equal((await completeActivity(db,'a',10,new Date(2026,11,29))).balance,40);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'b'));
  assert.equal(await lastScore(db),null);
  assert.equal((await completeActivity(db,'b',9,day)).balance,5);
  await saveProfiles(db,removeProfile(await loadProfiles(db),'b'));
  assert.equal(await lastScore(db),10);
});

test('Arrow Escape checkpoints and test rewards are scoped and validated',async t=>{
  const db=await setup(t);
  const session={sessionId:'arrow-one',gameId:'arrow-escape',protocol:'iqplaybox-game/1',count:30};
  const recv=receiver(session);
  assert.equal(recv(JSON.stringify({...session,type:'GAME_READY',messageId:'1'})),'ready');
  const state={unlocked:3,stars:[3,2,...Array(28).fill(0)],screen:'game',level:3,removed:[1,3],life:2,hints:0,restarts:1,vibrate:true};
  for(const payload of [{...state,unlocked:31},{...state,removed:[1,1]},{...state,stars:[9]},{...state,diamondCredit:50}]){
    assert.equal(recv(JSON.stringify({...session,type:'CHECKPOINT_SAVE',messageId:'2',payload})),null);
  }
  assert.deepEqual(recv(JSON.stringify({...session,type:'CHECKPOINT_SAVE',messageId:'2',payload:state})),state);
  assert.equal(recv(JSON.stringify({...session,type:'TEST_REWARD_REQUEST',messageId:'3',payload:{reason:'wallet'}})),null);
  assert.deepEqual(recv(JSON.stringify({...session,type:'TEST_REWARD_REQUEST',messageId:'3',payload:{reason:'hint'}})),{kind:'test-reward',reason:'hint'});
  await restoreGame(db,'arrow-escape',30);
  await saveGame(db,'a','arrow-escape',state);
  const glow={level:0,score:0,bits:40,moves:1};
  await saveGame(db,'a','glow-grid',glow);
  db.reopen();
  assert.deepEqual(await restoreGame(db,'arrow-escape',30),state);
  assert.deepEqual(await restoreGame(db,'glow-grid',12),glow);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'b'));
  assert.equal(await restoreGame(db,'arrow-escape',30),null);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'a'));
  assert.deepEqual(await restoreGame(db,'arrow-escape',30),state);
});

test('Arrowbud 3D retains independent profile checkpoints and validates compact save payloads',async t=>{
  const db=await setup(t);
  const session={sessionId:'bud-a',gameId:'arrowbud',protocol:'iqplaybox-game/1',count:40};
  const recv=receiver(session);
  assert.equal(recv(JSON.stringify({...session,type:'GAME_READY',messageId:'1'})),'ready');
  const bud={top:1,stars:Array(40).fill(0),sfx:true,music:true,buzz:true,screen:'game',
    level:1,removed:'010',hearts:3,hints:3,usedLife:false,usedHint:false,elapsed:2100,rotation:[0,0,0,1],zoom:1};
  for(const payload of [{...bud,removed:'fff'},{...bud,removed:'00'},{...bud,rotation:[0,0,0,0]},
    {...bud,level:41},{...bud,zoom:2},{...bud,stars:Array(39).fill(0)},{...bud,diamondCredit:50}]){
    assert.equal(recv(JSON.stringify({...session,type:'CHECKPOINT_SAVE',messageId:'2',payload})),null);
  }
  assert.deepEqual(recv(JSON.stringify({...session,type:'CHECKPOINT_SAVE',messageId:'2',payload:bud})),bud);
  assert.deepEqual(recv(JSON.stringify({...session,type:'TEST_REWARD_REQUEST',messageId:'3',payload:{reason:'hint'}})),{kind:'test-reward',reason:'hint'});
  const flat={unlocked:1,stars:Array(30).fill(0),screen:'game',level:1,removed:[0],life:3,hints:2,restarts:2,vibrate:true};
  await restoreGame(db,'arrowbud',40);
  await saveGame(db,'a','arrowbud',bud);
  await saveGame(db,'a','arrow-escape',flat);
  db.reopen();
  assert.deepEqual(await restoreGame(db,'arrowbud',40),bud);
  assert.deepEqual(await restoreGame(db,'arrow-escape',30),flat);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'b'));
  assert.equal(await restoreGame(db,'arrowbud',40),null);
  const highLevel={...bud,level:40,removed:'0'.repeat(92)};
  await saveGame(db,'b','arrowbud',highLevel);
  db.reopen();
  assert.deepEqual(await restoreGame(db,'arrowbud',40),highLevel);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'a'));
  assert.deepEqual(await restoreGame(db,'arrowbud',40),bud);
  assert.deepEqual(await restoreGame(db,'arrow-escape',30),flat);
});
