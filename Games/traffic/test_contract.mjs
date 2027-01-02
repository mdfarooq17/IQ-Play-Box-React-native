import assert from 'node:assert/strict';
import {validTraffic} from './checkpoint-contract.ts';
const traffic={version:1,screen:'game',level:100,stars:'0'.repeat(100),removed:Array.from({length:31},(_,i)=>i),lives:3,hints:3,heartAds:0,hintAds:0,sound:true};
assert.ok(validTraffic(traffic,100));
const raw=JSON.stringify({protocol:'iqplaybox-game/1',gameId:'traffic',sessionId:'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz',type:'CHECKPOINT_SAVE',messageId:'9999',payload:traffic});
assert.ok(raw.length<=1024,raw.length);
for(const s of [{...traffic,removed:[1,1]},{...traffic,removed:[2,1]},{...traffic,level:101},{...traffic,level:0},{...traffic,screen:'home'},{...traffic,stars:'4'.repeat(100)},{...traffic,hints:5},{...traffic,owner:'evil'}])assert.equal(validTraffic(s,100),false);
assert.equal(validTraffic(traffic,99),false);
console.log('Traffic candidate validator accepts bounded checkpoints and rejects malformed states');
