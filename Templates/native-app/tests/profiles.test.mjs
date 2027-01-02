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

import {readFileSync} from 'node:fs';
const candyLevels=JSON.parse(readFileSync(new URL('../../../Games/candy-pop/levels.json',import.meta.url),'utf8'));
const candySession={sessionId:'candy-a',gameId:'candy-pop',protocol:'iqplaybox-game/1',count:100,testRewards:true};
const candyState=(level=1)=>{const l=candyLevels[level-1];return {version:1,screen:'play',level,
  stars:'0'.repeat(100),scores:Array(100).fill(0),board:l.layout.flat().map(v=>['_','0','x','X'][v]).join(''),
  remaining:l.goals.map(g=>g.count),moves:l.moves,score:0,revives:0}};
function candyReceive(session=candySession){
  const recv=receiver(session);
  assert.equal(recv(JSON.stringify({...session,type:'GAME_READY',messageId:'1'})),'ready');
  return (payload,messageId='2',type='CHECKPOINT_SAVE',patch={})=>recv(JSON.stringify({...session,type,messageId,payload,...patch}));
}

test('Candy Pop validates the original level geometry, color and exact target caps for all 100 levels',()=>{
  assert.equal(candyLevels.length,100);
  for(let l=1;l<=100;l++){
    const state=candyState(l);
    assert.deepEqual(candyReceive()(state),state,'valid level '+l);
    const recv=candyReceive();
    const tile=state.board.indexOf('0');
    const badHole=state.board.slice(0,tile)+'_'+state.board.slice(tile+1);
    const colors=candyLevels[l-1].numColors;
    const badCandy=state.board.slice(0,tile)+(colors===4?'4':colors===5?'5':'Z')+state.board.slice(tile+1);
    for(const wrong of [{...state,board:badHole},{...state,board:badCandy},{...state,moves:state.moves+1},
      {...state,remaining:[state.remaining[0]+1,...state.remaining.slice(1)]}]){
      assert.equal(recv(wrong),null,'invalid level '+l);
    }
    assert.deepEqual(recv(state),state);
  }
});
test('Candy Pop accepts bounded high score history, denies malformed or privileged messages and gates test reward',()=>{
  const state={...candyState(),stars:'3'.repeat(100),scores:Array(100).fill(10000000),score:10000000};
  const recv=candyReceive();
  assert.ok(JSON.stringify({...candySession,type:'CHECKPOINT_SAVE',messageId:'2',payload:state}).length>1024);
  for(const payload of [{...state,score:10000001},{...state,stars:'9'.repeat(100)},{...state,scores:[0]},
    {...state,level:101},{...state,board:'x'.repeat(49)},{...state,revives:2},
    {...state,screen:'won'},{...state,diamondCredit:50}]){
    assert.equal(recv(payload),null);
  }
  assert.equal(recv(state,'2','CHECKPOINT_SAVE',{padding:'X'.repeat(2048)}),null);
  assert.equal(recv(state,'2','CHECKPOINT_SAVE',{gameId:'arrowbud'}),null);
  assert.equal(recv(state,'2','CHECKPOINT_SAVE',{sessionId:'other'}),null);
  assert.equal(recv(state,'5'),null);
  assert.deepEqual(recv(state),state);
  assert.equal(recv(state),null);
  assert.equal(recv({reason:'revive'},'3','TEST_REWARD_REQUEST'),null,'no loss yet');
  const lost={...state,moves:0,screen:'lost'};
  assert.deepEqual(recv(lost,'3'),lost);
  assert.equal(recv({reason:'hint'},'4','TEST_REWARD_REQUEST'),null);
  assert.deepEqual(recv({reason:'revive'},'4','TEST_REWARD_REQUEST'),{kind:'test-reward',reason:'revive'});
  const revived={...state,moves:5,revives:1};
  assert.deepEqual(recv(revived,'5'),revived);
  assert.deepEqual(recv({...revived,screen:'lost',moves:0},'6'),{...revived,screen:'lost',moves:0});
  assert.equal(recv({reason:'revive'},'7','TEST_REWARD_REQUEST'),null,'revive already used');
  const disabled=candyReceive({...candySession,testRewards:false});
  assert.deepEqual(disabled(lost),lost);
  assert.equal(disabled({reason:'revive'},'3','TEST_REWARD_REQUEST'),null);
});
test('Candy Pop profile saves coexist with flat Arrow Escape and Arrowbud, restore after reopen and remove only the deleted owner',async t=>{
  const db=await setup(t);
  const sam={...candyState(1),score:120,moves:25,stars:'3'+'0'.repeat(99),scores:[450,...Array(99).fill(0)]};
  const alex={...candyState(100),score:160,moves:16};
  const flat={unlocked:1,stars:Array(30).fill(0),screen:'game',level:1,removed:[0],life:3,hints:2,restarts:2,vibrate:true};
  const bud={top:1,stars:Array(40).fill(0),sfx:true,music:true,buzz:true,screen:'game',
    level:1,removed:'010',hearts:3,hints:3,usedLife:false,usedHint:false,elapsed:2100,rotation:[0,0,0,1],zoom:1};
  assert.equal(await restoreGame(db,'candy-pop',100),null);
  await saveGame(db,'a','candy-pop',sam);
  await saveGame(db,'a','arrow-escape',flat);
  await saveGame(db,'a','arrowbud',bud);
  db.reopen();
  assert.deepEqual(await restoreGame(db,'candy-pop',100),sam);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'b'));
  assert.equal(await restoreGame(db,'candy-pop',100),null);
  await saveGame(db,'a','candy-pop',alex); // stale profile cannot overwrite Sam
  await saveGame(db,'b','candy-pop',alex);
  db.reopen();
  assert.deepEqual(await restoreGame(db,'candy-pop',100),alex);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'a'));
  assert.deepEqual(await restoreGame(db,'candy-pop',100),sam);
  assert.deepEqual(await restoreGame(db,'arrow-escape',30),flat);
  assert.deepEqual(await restoreGame(db,'arrowbud',40),bud);
  await saveProfiles(db,removeProfile(await loadProfiles(db),'b'));
  assert.deepEqual(await restoreGame(db,'candy-pop',100),sam);
  assert.equal((await db.execute("SELECT * FROM game_progress WHERE game='candy-pop'")).rows.length,1);
});

test('Traffic Escape receiver exact bounds and optional test reward rules',()=>{
  const tr={version:1,screen:'game',level:1,stars:'0'.repeat(100),removed:[0],lives:3,hints:0,heartAds:0,hintAds:0,sound:true};
  function connect(gameId,testRewards=true){
    const session={sessionId:'puzzle-a',gameId,protocol:'iqplaybox-game/1',count:100,testRewards};
    const recv=receiver(session);assert.equal(recv(JSON.stringify({...session,type:'GAME_READY',messageId:'1'})),'ready');
    return (payload,messageId='2',type='CHECKPOINT_SAVE',patch={})=>recv(JSON.stringify({...session,type,messageId,payload,...patch}));
  }
  let recv=connect('traffic');
  for(const state of [{...tr,removed:[5]},{...tr,removed:[0,0]},{...tr,hints:4},{...tr,diamondCredit:5}])assert.equal(recv(state),null);
  assert.equal(recv({reason:'hint'},'2','TEST_REWARD_REQUEST'),null);
  assert.deepEqual(recv(tr),tr);
  assert.equal(recv({reason:'revive'},'3','TEST_REWARD_REQUEST'),null);
  assert.deepEqual(recv({reason:'hint'},'3','TEST_REWARD_REQUEST'),{kind:'test-reward',reason:'hint'});
  assert.deepEqual(recv({...tr,hints:2,hintAds:1},'4'),{...tr,hints:2,hintAds:1});
  assert.equal(recv({reason:'hint'},'5','TEST_REWARD_REQUEST'),null);
  recv=connect('traffic',false);assert.deepEqual(recv(tr),tr);
  assert.equal(recv({reason:'hint'},'3','TEST_REWARD_REQUEST'),null);

  recv=connect('traffic');
  const lost={...tr,lives:0,heartAds:0};
  assert.deepEqual(recv(lost),lost);
  assert.deepEqual(recv({reason:'revive'},'3','TEST_REWARD_REQUEST'),{kind:'test-reward',reason:'revive'});
  const revived={...lost,lives:2,heartAds:1};
  assert.deepEqual(recv(revived,'4'),revived);
  assert.equal(recv({reason:'revive'},'5','TEST_REWARD_REQUEST'),null);

});

test('Traffic game saves remain independent across profile and cold database reopen',async t=>{
  const db=await setup(t);
  const traffic={version:1,screen:'game',level:1,stars:'0'.repeat(100),removed:[0],lives:3,hints:3,heartAds:0,hintAds:0,sound:true};
  assert.equal(await restoreGame(db,'traffic',100),null);
  await saveGame(db,'a','traffic',traffic);
  await saveGame(db,'a','candy-pop',candyState());db.reopen();
  assert.deepEqual(await restoreGame(db,'traffic',100),traffic);
  assert.deepEqual(await restoreGame(db,'candy-pop',100),candyState());
  await saveProfiles(db,selectProfile(await loadProfiles(db),'b'));
  assert.equal(await restoreGame(db,'traffic',100),null);
  const other={...traffic,level:100,removed:[2,3]};
  await saveGame(db,'a','traffic',other);await saveGame(db,'b','traffic',other);db.reopen();
  assert.deepEqual(await restoreGame(db,'traffic',100),other);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'a'));
  assert.deepEqual(await restoreGame(db,'traffic',100),traffic);
  await saveProfiles(db,removeProfile(await loadProfiles(db),'b'));
  assert.equal((await db.execute("SELECT * FROM game_progress WHERE game='traffic'")).rows.length,1);
});

test('Opt-in lifecycle ACK is strictly session/game/id scoped; old games cannot use it',()=>{
  const session={sessionId:'life-a',gameId:'traffic',protocol:'iqplaybox-game/1',count:100,lifecycleAck:true};
  const recv=receiver(session);
  const send=(type,messageId,payload={},patch={})=>recv(JSON.stringify({...session,type,messageId,payload,...patch}));
  assert.equal(send('GAME_READY','1'),'ready');
  for(const p of [{paused:false,hostMessageId:1},{paused:false,hostMessageId:'0'},
      {paused:false,hostMessageId:'01'},{paused:0,hostMessageId:'1'},{paused:false,hostMessageId:'1',wallet:5}]){
    assert.equal(send('HOST_STATE_ACK','2',p),null);
  }
  assert.equal(send('HOST_STATE_ACK','2',{paused:false,hostMessageId:'1'},{sessionId:'other'}),null);
  assert.equal(send('HOST_STATE_ACK','2',{paused:false,hostMessageId:'1'},{gameId:'arrowbud'}),null);
  const ack={paused:false,hostMessageId:'1'};
  assert.deepEqual(send('HOST_STATE_ACK','2',ack),{kind:'host-state-ack',...ack});
  assert.equal(send('HOST_STATE_ACK','2',ack),null,'duplicate replay does not change native state');
  assert.deepEqual(send('HOST_STATE_ACK','3',{paused:true,hostMessageId:'2'}),{kind:'host-state-ack',paused:true,hostMessageId:'2'});
  const old={...session,gameId:'arrow-escape',count:30};const oldRecv=receiver(old);
  assert.equal(oldRecv(JSON.stringify({...old,type:'GAME_READY',messageId:'1'})),'ready');
  assert.equal(oldRecv(JSON.stringify({...old,type:'HOST_STATE_ACK',messageId:'2',payload:ack})),null);
});

test('Bus receiver bounds and optional test reward rules are separate',()=>{
  const tr={version:1,screen:'game',level:1,stars:'0'.repeat(100),removed:[0],lives:3,hints:0,heartAds:0,hintAds:0,sound:true};
  const bus={version:1,screen:'game',level:1,stars:'0'.repeat(100),gone:[0],stands:[null,null,null,null],hearts:0,heartUsed:false,extra:false,wrong:3,sound:true};
  function connect(gameId,testRewards=true){
    const session={sessionId:'puzzle-a',gameId,protocol:'iqplaybox-game/1',count:100,testRewards};
    const recv=receiver(session);assert.equal(recv(JSON.stringify({...session,type:'GAME_READY',messageId:'1'})),'ready');
    return (payload,messageId='2',type='CHECKPOINT_SAVE',patch={})=>recv(JSON.stringify({...session,type,messageId,payload,...patch}));
  }
  let recv=connect('traffic');
  for(const state of [bus,{...tr,removed:[5]},{...tr,removed:[0,0]},{...tr,hints:4},{...tr,diamondCredit:5}])assert.equal(recv(state),null);
  assert.equal(recv({reason:'hint'},'2','TEST_REWARD_REQUEST'),null);
  assert.deepEqual(recv(tr),tr);
  assert.equal(recv({reason:'revive'},'3','TEST_REWARD_REQUEST'),null);
  assert.deepEqual(recv({reason:'hint'},'3','TEST_REWARD_REQUEST'),{kind:'test-reward',reason:'hint'});
  assert.deepEqual(recv({...tr,hints:2,hintAds:1},'4'),{...tr,hints:2,hintAds:1});
  assert.equal(recv({reason:'hint'},'5','TEST_REWARD_REQUEST'),null);
  recv=connect('traffic',false);assert.deepEqual(recv(tr),tr);
  assert.equal(recv({reason:'hint'},'3','TEST_REWARD_REQUEST'),null);

  recv=connect('bus-jam');
  for(const state of [tr,{...bus,gone:[5]},{...bus,stands:[[1,6],null,null,null]},{...bus,stands:[[0,0],null,null,null]},{...bus,wrong:0},{...bus,diamondCredit:5}])assert.equal(recv(state),null);
  assert.deepEqual(recv(bus),bus);
  assert.equal(recv({reason:'hint'},'3','TEST_REWARD_REQUEST'),null);
  assert.deepEqual(recv({reason:'revive'},'3','TEST_REWARD_REQUEST'),{kind:'test-reward',reason:'revive'});
  const once={...bus,hearts:1,heartUsed:true};assert.deepEqual(recv(once,'4'),once);
  assert.equal(recv({reason:'revive'},'5','TEST_REWARD_REQUEST'),null);
  const full={...once,gone:[],stands:[[0,1],[1,1],[2,1],[3,1]]};
  assert.deepEqual(recv(full,'5'),full);
  assert.deepEqual(recv({reason:'revive'},'6','TEST_REWARD_REQUEST'),{kind:'test-reward',reason:'revive'});
  const extra={...full,extra:true,stands:[...full.stands,null]};assert.deepEqual(recv(extra,'7'),extra);
  assert.equal(recv({reason:'revive'},'8','TEST_REWARD_REQUEST'),null);
});


test('Traffic and Bus game saves remain independent across profile and cold database reopen',async t=>{
  const db=await setup(t);
  const traffic={version:1,screen:'game',level:1,stars:'0'.repeat(100),removed:[0],lives:3,hints:3,heartAds:0,hintAds:0,sound:true};
  const bus={version:1,screen:'game',level:1,stars:'0'.repeat(100),gone:[0],stands:[null,null,null,null],hearts:3,heartUsed:false,extra:false,wrong:0,sound:true};
  assert.equal(await restoreGame(db,'traffic',100),null);
  await saveGame(db,'a','traffic',traffic);await saveGame(db,'a','bus-jam',bus);
  await saveGame(db,'a','candy-pop',candyState());db.reopen();
  assert.deepEqual(await restoreGame(db,'traffic',100),traffic);
  assert.deepEqual(await restoreGame(db,'bus-jam',100),bus);
  assert.deepEqual(await restoreGame(db,'candy-pop',100),candyState());
  await saveProfiles(db,selectProfile(await loadProfiles(db),'b'));
  assert.equal(await restoreGame(db,'traffic',100),null);assert.equal(await restoreGame(db,'bus-jam',100),null);
  const other={...traffic,level:100,removed:[2,3]};
  await saveGame(db,'a','traffic',other);await saveGame(db,'b','traffic',other);db.reopen();
  assert.deepEqual(await restoreGame(db,'traffic',100),other);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'a'));
  assert.deepEqual(await restoreGame(db,'traffic',100),traffic);
  assert.deepEqual(await restoreGame(db,'bus-jam',100),bus);
  await saveProfiles(db,removeProfile(await loadProfiles(db),'b'));
  assert.equal((await db.execute("SELECT * FROM game_progress WHERE game='traffic'")).rows.length,1);
});

test('Bus lifecycle ACK is opt-in and isolated from Traffic and other sessions',()=>{
  const session={sessionId:'bus-session',gameId:'bus-jam',protocol:'iqplaybox-game/1',count:100,lifecycleAck:true};
  const ack={paused:false,hostMessageId:'1'};
  const recv=receiver(session);
  const send=(type,messageId,payload,patch={})=>recv(JSON.stringify({...session,type,messageId,payload,...patch}));
  assert.equal(send('GAME_READY','1',{}),'ready');
  assert.equal(send('HOST_STATE_ACK','2',ack,{gameId:'traffic'}),null);
  assert.equal(send('HOST_STATE_ACK','2',ack,{sessionId:'wrong'}),null);
  assert.deepEqual(send('HOST_STATE_ACK','2',ack),{kind:'host-state-ack',...ack});
  assert.equal(send('HOST_STATE_ACK','2',ack),null);
});

test('Bubble checkpoints use original eight-level bounds, deny malformed data and never request ads',()=>{
  const session={sessionId:'bubble-session',gameId:'bubbles',protocol:'iqplaybox-game/1',count:8,testRewards:true,lifecycleAck:true};
  const initial={version:1,screen:'game',level:1,best:Array(8).fill(0),completed:0,
    cells:'0010120220330420530600700830910a20b10c30d20e20f00g00i30j20k30l30m00n30o10p10q1',shots:25,next:0,removed:0,combo:0,lostLine:false,flight:null,haptic:true};
  // Exact first board cells from recovered source fixture are populated below.
  const recv=receiver(session);
  const send=(type,messageId,payload,patch={})=>recv(JSON.stringify({...session,type,messageId,payload,...patch}));
  assert.equal(send('GAME_READY','1',{}),'ready');
  const ack={paused:false,hostMessageId:'1'};
  assert.equal(send('HOST_STATE_ACK','2',ack,{gameId:'bus-jam'}),null);
  assert.deepEqual(send('HOST_STATE_ACK','2',ack),{kind:'host-state-ack',...ack});
  for(const state of [{...initial,level:9},{...initial,cells:'001001'+initial.cells},{...initial,removed:1},{...initial,owner:'forged'},{...initial,flight:[0,1]},{...initial,best:[0]}])assert.equal(send('CHECKPOINT_SAVE','3',state),null);
  assert.deepEqual(send('CHECKPOINT_SAVE','3',initial),initial);
  for(const reason of ['hint','revive','restart'])assert.equal(send('TEST_REWARD_REQUEST','4',{reason}),null);
  const shot={...initial,shots:24,flight:[.6,-.8]};
  assert.deepEqual(send('CHECKPOINT_SAVE','4',shot),shot);
});

test('Bubble saves coexist independently across profiles and SQLite reopen',async t=>{
  const db=await setup(t);
  const a={version:1,screen:'game',level:1,best:Array(8).fill(0),completed:0,cells:'0010120220420530600700830910a20b10d20e20f00g00j20m00n30o10p10q10u0',shots:22,next:1,removed:7,combo:7,lostLine:false,flight:null,haptic:true};
  const b={...a,screen:'home',cells:'',shots:0,next:0,removed:0,combo:0,haptic:false};
  assert.equal(await restoreGame(db,'bubbles',8),null);
  await saveGame(db,'a','bubbles',a);await saveGame(db,'a','candy-pop',candyState());
  db.reopen();assert.deepEqual(await restoreGame(db,'bubbles',8),a);
  assert.deepEqual(await restoreGame(db,'candy-pop',100),candyState());
  await saveProfiles(db,selectProfile(await loadProfiles(db),'b'));
  assert.equal(await restoreGame(db,'bubbles',8),null);
  await saveGame(db,'a','bubbles',b);await saveGame(db,'b','bubbles',b);
  db.reopen();assert.deepEqual(await restoreGame(db,'bubbles',8),b);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'a'));
  assert.deepEqual(await restoreGame(db,'bubbles',8),a);
  await saveProfiles(db,removeProfile(await loadProfiles(db),'b'));
  assert.equal((await db.execute("SELECT * FROM game_progress WHERE game='bubbles'")).rows.length,1);
});

import {validPuppy} from '../gameStore.ts';
const puppyState=()=>({version:1,screen:'draw',level:1,stars:Array(24).fill(0),hint:false,usedHint:false});
test('Puppy validates exact 24-level checkpoint, identity, lifecycle and capped QA reward',()=>{
  const session={sessionId:'puppy-session',gameId:'puppy-rescue',protocol:'iqplaybox-game/1',count:24,testRewards:true,lifecycleAck:true};
  const recv=receiver(session),send=(type,messageId,payload,over={})=>recv(JSON.stringify({...session,type,messageId:String(messageId),payload,...over}));
  const state=puppyState(),lost={...state,screen:'lost'};
  assert.equal(validPuppy(state,23),false);
  for(const invalid of [null,[],{...state,level:25},{...state,stars:[0]},{...state,stars:Array(24).fill(4)},
    {...state,hint:true},{...state,owner:'fake'},{...state,screen:'menu',usedHint:true},{...state,screen:'run'}])
    assert.equal(validPuppy(invalid,24),false);
  assert.equal(send('GAME_READY',1,{}),'ready');
  const ack={paused:false,hostMessageId:'1'};
  assert.equal(send('HOST_STATE_ACK',2,ack,{gameId:'bus-jam'}),null);
  assert.deepEqual(send('HOST_STATE_ACK',2,ack),{kind:'host-state-ack',...ack});
  assert.deepEqual(send('CHECKPOINT_SAVE',3,state),state);
  assert.equal(send('TEST_REWARD_REQUEST',4,{reason:'hint'}),null);
  assert.deepEqual(send('CHECKPOINT_SAVE',4,lost),lost);
  assert.equal(send('TEST_REWARD_REQUEST',5,{reason:'revive'}),null);
  assert.deepEqual(send('TEST_REWARD_REQUEST',5,{reason:'hint'}),{kind:'test-reward',reason:'hint'});
  assert.deepEqual(send('TEST_REWARD_REQUEST',6,{reason:'hint'}),{kind:'test-reward',reason:'hint'});
  assert.equal(send('TEST_REWARD_REQUEST',7,{reason:'hint'}),null);
  assert.deepEqual(send('CHECKPOINT_SAVE',7,lost),lost);
  assert.equal(send('TEST_REWARD_REQUEST',8,{reason:'hint'}),null);
  assert.deepEqual(send('CHECKPOINT_SAVE',8,state),state);
  assert.deepEqual(send('CHECKPOINT_SAVE',9,lost),lost);
  assert.deepEqual(send('TEST_REWARD_REQUEST',10,{reason:'hint'}),{kind:'test-reward',reason:'hint'});
  const production=receiver({...session,testRewards:false});
  const p=(type,messageId,payload)=>production(JSON.stringify({...session,type,messageId:String(messageId),payload}));
  assert.equal(p('GAME_READY',1,{}),'ready');assert.deepEqual(p('CHECKPOINT_SAVE',2,lost),lost);
  assert.equal(p('TEST_REWARD_REQUEST',3,{reason:'hint'}),null);
});
test('Puppy best stars and selected level/hint persist per profile alongside previous games',async t=>{
  const db=await setup(t),a={...puppyState(),level:2,hint:true,usedHint:true};a.stars[0]=3;
  assert.equal(await restoreGame(db,'puppy-rescue',24),null);
  await saveGame(db,'a','puppy-rescue',a);await saveGame(db,'a','candy-pop',candyState());
  db.reopen();assert.deepEqual(await restoreGame(db,'puppy-rescue',24),a);
  assert.deepEqual(await restoreGame(db,'candy-pop',100),candyState());
  await saveProfiles(db,selectProfile(await loadProfiles(db),'b'));
  assert.equal(await restoreGame(db,'puppy-rescue',24),null);
  const b={...puppyState(),level:24,screen:'lost'};
  await saveGame(db,'a','puppy-rescue',b);await saveGame(db,'b','puppy-rescue',b);
  db.reopen();assert.deepEqual(await restoreGame(db,'puppy-rescue',24),b);
  await saveProfiles(db,selectProfile(await loadProfiles(db),'a'));
  assert.deepEqual(await restoreGame(db,'puppy-rescue',24),a);
  await saveProfiles(db,removeProfile(await loadProfiles(db),'b'));
  assert.equal((await db.execute("SELECT * FROM game_progress WHERE game='puppy-rescue'")).rows.length,1);
});
