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
