import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const dir=new URL('.',import.meta.url).pathname;
const levels=JSON.parse(readFileSync(dir+'levels.json','utf8'));
const source=readFileSync(dir+'game.js','utf8');
const code=source.split('// HOST_UI_START')[0];
const BubbleBoard=new Function('levels',code+'\nreturn BubbleBoard')(levels);
// Fixed recovery results from user's original compiled Flutter PRNG.
assert.deepEqual(levels.map(l=>l.cells.length),[26,26,34,34,43,43,51,51]);
assert.deepEqual(levels.map(l=>l.seed),[1018,1429,1840,2251,2662,3073,3484,3895]);
assert.deepEqual(levels[0].cells.slice(0,5),[[0,1],[1,2],[2,2],[3,3],[4,2]]);
assert.deepEqual(levels[7].cells.slice(0,5),[[0,4],[1,4],[2,4],[3,0],[4,4]]);
assert.deepEqual(levels.map(l=>l.shots),[25,26,27,28,29,30,31,32]);
for(const data of levels){
 const b=new BubbleBoard(data.id);
 assert.deepEqual([...b.cells],data.cells);
 assert.equal(b.next,b.chooseColor());
 assert.equal(b.encodeCells().length,data.cells.length*3);
 const restore=new BubbleBoard(data.id);restore.restoreCells(b.encodeCells());assert.deepEqual([...restore.cells],[...b.cells]);
 assert.equal(b.width(0),9);assert.equal(b.width(1),8);
 assert.deepEqual([...b.neighbors(9)],[10,0,18,1,19]);
}
{
 const b=new BubbleBoard(1);
 const [p,v]=b.advance({x:.949,y:.9},{x:.8,y:-.6},.02);
 assert.ok(p.x<1-BubbleBoard.radius&&p.y<.9&&v.x<0);
 assert.ok(b.shoot({x:.5,y:.2}));const before=b.shots;
 assert.equal(b.shoot({x:.9,y:.2}),false);assert.equal(b.shots,before);
 for(let i=0;i<90&&b.flight;i++)b.tick();
 assert.equal(b.flight,null);
}
{
 const b=new BubbleBoard(1);b.cells=new Map([[0,0],[1,0],[9,1]]);b.flyingColor=0;
 b.land(b.point(2),1);
 assert.equal(b.cells.size,0);assert.equal(b.combo,4);assert.equal(b.removed,4);
 assert.equal(b.score,60);assert.equal(b.result(),'win');
 assert.equal(b.effects.filter(e=>e.fall).length,1);
 assert.equal(b.effects.filter(e=>!e.fall).length,3);
 assert.equal(b.effects.find(e=>e.fall).id,9);
}
{
 const b=new BubbleBoard(1);
 b.cells=new Map([[0,0],[90,1]]);
 b.flyingColor=2;b.land(b.point(1),0);
 assert.ok(b.lostLine);assert.equal(b.result(),'loss');
 const last=new BubbleBoard(1);last.shots=1;
 last.shoot({x:.5,y:.91});assert.equal(last.result(),null);
 for(let i=0;i<90&&last.flight;i++)last.tick();
 assert.equal(last.result(),'loss');
}
const solutions=[
 {seq:[.05,.37,.34,.1,.39,.14,.14,.01,.28,.54],score:540},
 {seq:[.1,.23,.25,.5,.07,.21,.01],score:495},
 {seq:[.01,.03,.3,.34,.05,.13,.01],score:615},
 {seq:[.06,.57,.01,.01,.04,.22,.56],score:615},
 {seq:[.22,.01,.01,.18,.27,.37,.01,.34,.01,.04,.01,.01,.21],score:840},
 {seq:[.29,.31,.01,.01,.38,.37,.14],score:750},
 {seq:[.01,.23,.01,.01,.05,.08,.02,.01],score:885},
 {seq:[.27,.41,.01,.12,.06,.01,.01,.19,.01,.2,.33],score:930}
];
for(let i=0;i<8;i++){
 const b=new BubbleBoard(i+1);
 for(const x of solutions[i].seq){
  assert.ok(b.shoot({x,y:.91}));
  for(let f=0;f<200&&b.flight;f++)b.tick();
  assert.equal(b.flight,null);
 }
 assert.equal(b.result(),'win');assert.equal(b.score,solutions[i].score);assert.ok(b.shots>0);
}
assert.ok(!/localStorage|fetch\(|XMLHttpRequest|requestTestReward|new Function|https?:\/\//.test(source));
console.log('Original seeded fixture, exact stagger, wall reflection, shot limits, matching cluster and detached drop, stable encoded order; all eight original boards solved within limits PASS');

for(const dx of [-.001,0,.001])for(const dy of [-.001,0,.001]){
 const b=new BubbleBoard(1);
 for(const x of [.05,.37,.34,.1,.39,.14,.14]){
   b.shoot({x:x+dx,y:.91+dy});while(b.flight)b.tick();
 }
 assert.equal(b.cells.size,7);assert.equal(b.shots,18);assert.equal(b.score,390);
 assert.equal(b.effects.filter(e=>e.fall).length,3);
 assert.equal(b.encodeCells(),'0120220530830a20b10j2');
}
