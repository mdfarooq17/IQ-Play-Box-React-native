import assert from 'node:assert/strict';
import {validBubble} from './checkpoint-contract.ts';
const base={version:1,screen:'game',level:8,best:Array(8).fill(0),completed:0,cells:'',shots:0,next:0,removed:83,combo:3,lostLine:false,flight:null,haptic:true};
assert.ok(validBubble(base,8));
const cells=Array.from({length:99},(_,i)=>i).filter(id=>!(Math.floor(id/9)%2&&id%9===8)).slice(0,82).map(id=>id.toString(36).padStart(2,'0')+'1').join('');
const inFlight={...base,cells,removed:0,combo:0,flight:[.6,-.8]};
assert.ok(validBubble(inFlight,8));
assert.ok(JSON.stringify({protocol:'iqplaybox-game/1',gameId:'bubbles',sessionId:'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz',type:'CHECKPOINT_SAVE',messageId:'9999',payload:inFlight}).length<1024);
for(const s of [{...base,level:9},{...base,best:[0]},{...base,best:Array(8).fill(1)},{...base,completed:256},{...base,removed:82},{...base,cells:'!!1'},
  {...inFlight,flight:[.6,.8]},{...inFlight,flight:[0,0]},{...inFlight,flight:[Infinity,0]},{...inFlight,flight:null},
  {...inFlight,cells:'001'+cells},{...inFlight,cells:cells+'zzz'},{...inFlight,cells:'081'+cells},{...inFlight,owner:'bad'}])
 assert.equal(validBubble(s,8),false,JSON.stringify(s));
const home={...base,screen:'home',level:1,cells:'',shots:0,next:0,removed:0,combo:0};
assert.ok(validBubble(home,8));assert.equal(validBubble({...home,flight:[0,-1]},8),false);
console.log('Bubble checkpoint contract accepts original-bounded state under 1024 characters; rejects malformed and inconsistent snapshots');
