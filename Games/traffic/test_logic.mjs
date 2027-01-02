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
   const attrs=new Map();
   const n={id,style:{},setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),getAttribute:k=>attrs.get(k)??null,innerHTML:'',textContent:'',children:[],className:'',disabled:false,offsetWidth:100,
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
 assert.equal(t.eval("$('traffic-content').getAttribute('aria-hidden')"),'true');
 assert.equal(t.eval("$('overlay').getAttribute('aria-hidden')"),'true');
 const before=t.eval('JSON.stringify(cars.map(c=>[c.x,c.y]))');
 t.frames.pop()(33);
 assert.equal(t.eval('JSON.stringify(cars.map(c=>[c.x,c.y]))'),before);
 t.send('HOST_RESUME',3);
 assert.equal(t.eval("$('traffic-content').getAttribute('aria-hidden')"),null);
 assert.equal(t.eval("$('overlay').getAttribute('aria-hidden')"),null);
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
