import assert from 'node:assert/strict';
import {validTraffic,validBus} from './checkpoint-contract.ts';
const traffic={version:1,screen:'game',level:100,stars:'0'.repeat(100),removed:Array.from({length:31},(_,i)=>i),lives:3,hints:3,heartAds:0,hintAds:0,sound:true};
const bus={version:1,screen:'game',level:100,stars:'0'.repeat(100),gone:Array.from({length:115},(_,i)=>i),stands:[[115,3],[116,3],[117,3],[118,3],[119,3]],hearts:1,heartUsed:true,extra:true,wrong:3,sound:false};
assert.ok(validTraffic(traffic,100));assert.ok(validBus(bus,100));
for(const state of [traffic,bus]){
 const raw=JSON.stringify({protocol:'iqplaybox-game/1',gameId:'bus-jam',sessionId:'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz',type:'CHECKPOINT_SAVE',messageId:'9999',payload:state});
 assert.ok(raw.length<=1024,raw.length);
}
for(const s of [{...traffic,removed:[1,1]},{...traffic,removed:[2,1]},{...traffic,level:101},{...traffic,level:0},{...traffic,screen:'home'},{...traffic,stars:'4'.repeat(100)},{...traffic,hints:5},{...traffic,owner:'evil'}])assert.equal(validTraffic(s,100),false);
for(const s of [{...bus,stands:[[0,7],null,null,null,null]},{...bus,stands:[[115,7],[115,2],null,null,null]},{...bus,stands:[[115,8],null,null,null,null]},{...bus,stands:[]},{...bus,hearts:2},{...bus,gone:[120]},{...bus,screen:'home'},{...bus,owner:'evil'}])assert.equal(validBus(s,100),false);
assert.equal(validTraffic(traffic,99),false);assert.equal(validBus(bus,99),false);
console.log('Both native-host candidate validators accept largest bounded snapshots under 1KB, reject malformed states');
