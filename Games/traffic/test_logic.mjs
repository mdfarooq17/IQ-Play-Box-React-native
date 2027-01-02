import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {resolve} from 'node:path';
const root=resolve(new URL('../../',import.meta.url).pathname);
const bridge=readFileSync(root+'/SDK/bridge.js','utf8');
const getCode=game=>readFileSync(root+'/Games/'+game+'/game.js','utf8');
const cp=context=>JSON.parse(context.eval('JSON.stringify(checkpoint())'));
function make(game,saved=null){
 const nodes=new Map(),listeners=new Map(),msgs=[],frames=[];
 const noop=()=>{};
 const gradient={addColorStop:noop};
 const canvas=new Proxy({createLinearGradient:()=>gradient},{get:(o,k)=>o[k]??noop,set:(o,k,v)=>(o[k]=v,true)});
 const node=id=>{
   if(nodes.has(id))return nodes.get(id);
   const classes=new Set(['game','select','overlay','modal'].includes(id)?['hide','hidden']:[]);
   const n={id,style:{},innerHTML:'',textContent:'',children:[],className:'',disabled:false,offsetWidth:100,
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle:(k,v)=>v===undefined?classes.has(k)?classes.delete(k):classes.add(k):v?classes.add(k):classes.delete(k)},
      append(x){this.children.push(x)},querySelector:()=>null,querySelectorAll:()=>[],getContext:()=>canvas,
      addEventListener(type,fn){this[type]=fn},getBoundingClientRect:()=>({left:0,top:0,width:420,height:520})};
   nodes.set(id,n);return n;
 };
 const document={readyState:'complete',getElementById:node,createElement:()=>node('node-'+Math.random()),body:{inert:false,style:{}},addEventListener(type,fn){listeners.set(type,fn)}};
 const ctx=vm.createContext({console,document,performance:{now:()=>0},requestAnimationFrame:fn=>frames.push(fn),ReactNativeWebView:{postMessage:x=>msgs.push(JSON.parse(x))},addEventListener:noop,Math,config:{protocol:'iqplaybox-game/1',sessionId:'unit',gameId:game,count:100,saved,lifecycleAck:true},levels:Array.from({length:100},(_,i)=>({id:i+1})),setTimeout:noop,clearTimeout:noop});
 ctx.window=ctx;
 vm.runInContext(bridge+'\n'+getCode(game),ctx,{timeout:120000});
 const context={eval:(s,timeout=180000)=>vm.runInContext(s,ctx,{timeout}),msgs,nodes,frames,send(type,messageId,payload={}){listeners.get('message')({data:JSON.stringify({protocol:'iqplaybox-game/1',sessionId:'unit',gameId:game,messageId:String(messageId),type,payload})})}};
 for(let i=0;!msgs.length&&i<5;i++){const callbacks=frames.splice(0);callbacks.forEach(fn=>fn(i*20));}
 assert.equal(msgs[0].type,'GAME_READY');
 context.send('HOST_RESUME',1);
 assert.equal(msgs.at(-1).type,'CHECKPOINT_SAVE');
 const first=msgs.slice(-2);
 assert.equal(first[0].type,'HOST_STATE_ACK');
 assert.deepEqual(first[0].payload,{paused:false,hostMessageId:'1'});
 context.send('HOST_RESUME',1); // lost-ACK recovery uses exact original frames.
 assert.deepEqual(msgs.slice(-2),first);
 return context;
}
{
 const t=make('traffic');
 assert.equal(t.eval("document.body.style.pointerEvents"),'');
 assert.equal(t.eval('stars.length'),100);
 t.eval('start(1)');
 assert.ok(t.eval('cars.length')>0);
 // Execute the original pointer handler, then simulate animation frames.
 t.eval("(()=>{const c=cars.find(v=>safe(v));$('board').pointerup({clientX:c.x,clientY:c.y});})()");
 assert.equal(t.eval('busy'),true);
 t.send('HOST_PAUSE',2);
 const before=t.eval('JSON.stringify(cars.map(c=>[c.x,c.y]))');
 t.frames.pop()(33);
 assert.equal(t.eval('JSON.stringify(cars.map(c=>[c.x,c.y]))'),before);
 t.send('HOST_RESUME',3);
 for(let now=66;t.eval('busy')&&now<10000;now+=33){const f=t.frames.pop();assert.ok(f);f(now)}
 assert.equal(t.eval('busy'),false);
 const state=cp(t);assert.equal(state.removed.length,1);
 assert.ok(JSON.stringify(t.msgs.at(-1)).length<1024);
 const restored=make('traffic',state);
 assert.equal(restored.eval('cars.length'),restored.eval('total-1'));
 restored.eval('hints=0;ad()');
 assert.equal(restored.msgs.at(-1).type,'TEST_REWARD_REQUEST');
 restored.send('HOST_TEST_REWARD',2,{approved:false});assert.equal(restored.eval('hints'),0);
 restored.eval('ad()');restored.send('HOST_TEST_REWARD',3,{approved:true});
 assert.equal(restored.eval('hints'),2);assert.equal(restored.eval('hintAds'),1);
 assert.equal(cp(make('traffic')).stars,'0'.repeat(100));
 console.log('Traffic: boot/lifecycle, actual pointer motion, host pause/freeze, save/reload, profile isolation, reward consent, message size PASS');
 const counts=JSON.parse(t.eval("JSON.stringify((()=>{const counts=[];for(let i of [1,5,16,30,60,100]){const list=generate(i);if(!list.length)throw Error('empty '+i);counts.push(list.length);while(list.length){if(!safe(list.at(-1),list))throw Error('blocked '+i);list.pop()}}return counts})())",300000));
 assert.equal(counts.length,6);
 console.log('Traffic: six sampled generated routes solvable in reverse insertion order; '+Math.min(...counts)+'–'+Math.max(...counts)+' vehicles');
}
{
 const b=make('bus-jam');
 b.eval('start(1)');
 assert.equal(b.eval('vehicles.length'),5);
 b.eval('move(vehicles[0])');
 assert.notEqual(b.eval('vehicles[0].state'),'lot');
 b.send('HOST_PAUSE',2);
 const old=b.eval("JSON.stringify(vehicles.map(v=>[v.state,v.tx,v.ty,v.filled]))");
 b.eval('update(.05)');
 assert.equal(b.eval("JSON.stringify(vehicles.map(v=>[v.state,v.tx,v.ty,v.filled]))"),old);
 const state=cp(b);assert.deepEqual(state.stands[0],[0,0]);
 const restored=make('bus-jam',state);
 assert.equal(restored.eval('vehicles[0].state'),'stand');
 restored.eval('hearts=0;wrong=3;heartFail();heartAd()');
 assert.equal(restored.msgs.at(-1).type,'TEST_REWARD_REQUEST');
 restored.send('HOST_TEST_REWARD',2,{approved:false});assert.equal(restored.eval('hearts'),0);
 restored.eval('heartAd()');restored.send('HOST_TEST_REWARD',3,{approved:true});assert.equal(restored.eval('hearts'),1);
 restored.eval('ad()');restored.send('HOST_TEST_REWARD',4,{approved:true});assert.equal(restored.eval('slots.length'),5);
 assert.equal(cp(make('bus-jam')).stars,'0'.repeat(100));
 b.send('HOST_RESUME',3);
 b.eval("for(let i=0;i<4000&&active;i++){let v=vehicles.find(v=>v.state==='lot'&&!blocked(v));if(v&&slots.includes(null))move(v);update(.05)}");
 assert.equal(b.eval('active'),false);
 assert.equal(cp(b).stars[0],'3');
 assert.equal(cp(b).gone.length,5);
 assert.ok(JSON.stringify(b.msgs.at(-1)).length<1024);
 console.log('Bus: boot/lifecycle, pause, action checkpoint restore, preview reward denial/approval, profile isolation, game completion, message size PASS');
 const counts=JSON.parse(b.eval("JSON.stringify((()=>{let counts=[];for(let l=1;l<=100;l++){let [vs,q]=generate(l);counts.push(vs.length);if(vs.reduce((n,v)=>n+v.cap,0)!==q.length)throw Error('capacity '+l);for(let i=0;i<vs.length;i++){let v=vs[i];if(vs.slice(i+1).some(o=>v.dx?Math.abs(o.y-v.y)<1&&(o.x-v.x)*v.dx>0:Math.abs(o.x-v.x)<1&&(o.y-v.y)*v.dy>0))throw Error('blocked '+l)}for(let c=0;c<10;c++)if(vs.filter(v=>v.color===c).reduce((n,v)=>n+v.cap,0)!==q.filter(x=>x===c).length)throw Error('color '+l)}return counts})())"));
 assert.equal(counts.length,100);
 console.log('Bus: 100 original generation escape orders & rider counts/colors valid; '+Math.min(...counts)+'–'+Math.max(...counts)+' vehicles');
}
for(const game of ['traffic','bus-jam']){
 const code=getCode(game);
 for(const pattern of [/localStorage/,/new Function/,/Demo rewarded ad/,/setInterval/,/https?:\/\/(?!www\.w3\.org\/2000\/svg)/])assert.ok(!pattern.test(code),game+' has forbidden dependency '+pattern);
 const levels=JSON.parse(readFileSync(root+'/Games/'+game+'/levels.json','utf8'));
 assert.deepEqual(levels.map(l=>l.id),Array.from({length:100},(_,i)=>i+1));
}
