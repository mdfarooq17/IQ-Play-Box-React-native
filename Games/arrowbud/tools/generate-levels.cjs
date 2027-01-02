// Recovered Arrowbud v1.0 geometry / level generator; deterministic migration seeds.
// Run from the game folder: node tools/generate-levels.cjs
const THREE=require('../assets/three.min.js');
const fs=require('node:fs');
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
let seed=1,F=[];
const R=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
/* shapes: any convex solid from its corner points */
const ring=(n,y,r)=>[...Array(n)].map((_,i)=>[r*Math.cos(i*2*Math.PI/n+.3),y,r*Math.sin(i*2*Math.PI/n+.3)]);
const box=(x,y,z)=>[-x,x].flatMap(a=>[-y,y].flatMap(b=>[-z,z].map(c=>[a,b,c])));
const P=1.618,Q=.618,signs=(a)=>a.reduce((l,v)=>l.flatMap(p=>v?[[...p,v],[...p,-v]]:[[...p,0]]),[[]]);
const SHAPES={Cube:box(1,1,1),Tower:box(1,1.45,1),'Tri prism':[...ring(3,-1,1.3),...ring(3,1,1.3)],Pyramid:[[-1,0,-1],[-1,0,1],[1,0,-1],[1,0,1],[0,1.5,0]],
'Penta prism':[...ring(5,-.9,1.2),...ring(5,.9,1.2)],House:[...box(1,.9,1),[0,1.9,0]],'Hex prism':[...ring(6,-.9,1.25),...ring(6,.9,1.25)],
Diamond:[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],Brick:box(1.5,1,1),'Tall box':box(1,1.5,1),Slab:box(1.5,.75,1.5),Dodeca:[...box(1,1,1),...[[0,Q,P],[Q,P,0],[P,0,Q]].flatMap(signs)]};
function faces(pts){const v=pts.map(p=>V(...p)),c=v.reduce((a,b)=>a.add(b),V(0,0,0)).multiplyScalar(1/v.length);v.forEach(p=>p.sub(c));const m=1.7/Math.max(...v.map(p=>p.length()));v.forEach(p=>p.multiplyScalar(m));
const out=[];for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)for(let k=j+1;k<v.length;k++){let n=v[j].clone().sub(v[i]).cross(v[k].clone().sub(v[i])).normalize();if(!n.length())continue;if(n.dot(v[i])<0)n.negate();const h=n.dot(v[i]);
if(v.some(p=>n.dot(p)>h+.01)||out.some(f=>f.n.dot(n)>.99))continue;const on=v.filter(p=>n.dot(p)>h-.01),o=on.reduce((a,b)=>a.add(b),V(0,0,0)).multiplyScalar(1/on.length),w0=on[0].clone().sub(o).normalize(),w1=n.clone().cross(w0);
const ang=p=>Math.atan2(p.clone().sub(o).dot(w1),p.clone().sub(o).dot(w0));on.sort((a,b)=>ang(a)-ang(b));
/* align the grid with the longest edge, so arrows run parallel or at 90° to it */
const E=on.map((a,m)=>on[(m+1)%on.length].clone().sub(a)),max=Math.max(...E.map(e=>e.length())),u=E.find(e=>e.length()>max-.01).clone().normalize(),w=n.clone().cross(u);out.push({n,o,u,w,p:on})}
/* pair neighbouring faces: both grids follow the shared edge, so lines cross it straight at 90° */
const long=(f,a,b)=>f.p.every((p,m)=>p.distanceTo(f.p[(m+1)%f.p.length])<a.distanceTo(b)+.01),done=new Set();
out.forEach(f=>f.p.forEach((a,m)=>{const b=f.p[(m+1)%f.p.length],g=out.find(g=>g!==f&&g.p.includes(a)&&g.p.includes(b));if(!g||done.has(f)||done.has(g)||!long(f,a,b)||!long(g,a,b))return;
[f,g].forEach(h=>{h.u=b.clone().sub(a).normalize();h.w=h.n.clone().cross(h.u);done.add(h)})}));
return out}
/* level design: built in reverse solving order, so always solvable */
const COL=[0x3563e9,0x7b4dff,0x0fa697,0xe8487d,0xf07c12,0x2b3a75],D=[[1,0],[-1,0],[0,1],[0,-1]];
const pick=a=>a[R()*a.length|0],K=(i,j)=>i+','+j;
function spec(l){const names=Object.keys(SHAPES),E=1.963;
/* shape, cell size (divides the edges exactly), arrow target (fill everything), longest arrow */
if(l>35)return[['Cube',E/18,999,6],['Brick',.103,999,6],['Tall box',.103,999,6],['Slab',.103,999,6],['Cube',E/20,999,6]][l-36];
if(l<4)return['Cube',E/[4,5,5][l-1],[10,18,24][l-1],4];
if(l<7)return['Cube',E/(l+4),[48,66,90][l-4],7];
if(l<21)return[names[2+(l-7)%6+(l>14&&l%3==0?1:0)],.15-(l-7)*.0018,999,8];
return[['Dodeca','House','Hex prism','Tower','Diamond','Penta prism'][(l-21)%6],.122-(l-21)*.0008,999,8]}
/* one surface grid: every cell knows its 4 neighbours, even over an edge */
function surface(s){F.forEach(f=>{f.axes=[f.u,f.u.clone().negate(),f.w,f.w.clone().negate()];f.cells=new Map();
const q=f.loc=f.p.map(p=>{const d=p.clone().sub(f.o);return[d.dot(f.u),d.dot(f.w)]}),off=[0,1].map(k=>{const v=q.map(a=>a[k]),lo=Math.min(...v),span=Math.max(...v)-lo;return lo+(span-(Math.max(1,Math.round(span/s))-1)*s)/2});
for(let i=0;i<30;i++)for(let j=0;j<30;j++){const x=off[0]+i*s,y=off[1]+j*s;if(q.every((a,k)=>{const b=q[(k+1)%q.length],dx=b[0]-a[0],dy=b[1]-a[1];return(dx*(y-a[1])-dy*(x-a[0]))/Math.hypot(dx,dy)>s*.4}))f.cells.set(K(i,j),{f,i,j,a:null,ray:0,nb:[],p:f.o.clone().addScaledVector(f.u,x).addScaledVector(f.w,y)})}});
F.forEach(f=>f.cells.forEach(c=>D.forEach((e,k)=>{const n=c.f.cells.get(K(c.i+e[0],c.j+e[1]));if(n)c.nb[k]={c:n,k}})));
/* wrap arrows over edges only where both faces' grids meet the edge at 90° and line up exactly (no bends, no jogs).
A link is kept only if it stays clear of every other line, so arrows never overlap. */
const exits=(f,p,d,min)=>f.p.map((a,m)=>{const b=f.p[(m+1)%f.p.length],edge=b.clone().sub(a),len=edge.length();edge.normalize();const out=edge.clone().cross(f.n);if(out.dot(f.o.clone().sub(a))>0)out.negate();const v=d.dot(out);if(v<min)return;const t=a.clone().sub(p).dot(out)/v,x=p.clone().addScaledVector(d,t),u=x.clone().sub(a).dot(edge);if(t>0&&t<=s*1.7&&u>s*.1&&u<len-s*.1)return{t,x,a,b}}).filter(Boolean).sort((a,b)=>a.t-b.t)[0];
const dist=(p,a,b)=>{const d=b.clone().sub(a),l=d.dot(d),u=l?Math.max(0,Math.min(1,p.clone().sub(a).dot(d)/l)):0;return p.distanceTo(a.clone().addScaledVector(d,u))};
const near=(a,b,c,d)=>{if(a.distanceTo(c)>a.distanceTo(b)+c.distanceTo(d)+s)return false;for(let i=0;i<=12;i++){if(dist(a.clone().lerp(b,i/12),c,d)<s*.45||dist(c.clone().lerp(d,i/12),a,b)<s*.45)return true}return false};
const lines=[];for(const f of F)for(const c of f.cells.values())for(const n of[c.nb[0],c.nb[2]])if(n&&n.c.f===f)lines.push({a:c.p,b:n.c.p,ends:[c,n.c]});
for(const min of[.999])F.forEach(f=>f.cells.forEach(c=>f.axes.forEach((d,k)=>{if(c.nb[k]||c.f.cells.has(K(c.i+D[k][0],c.j+D[k][1])))return;const x=exits(f,c.p,d,min);if(!x)return;
const g=F.find(g=>g!==f&&g.p.includes(x.a)&&g.p.includes(x.b));if(!g)return;const found=[];
g.cells.forEach(y=>g.axes.forEach((back,m)=>{if(y.nb[m]||g.cells.has(K(y.i+D[m][0],y.j+D[m][1])))return;const z=exits(g,y.p,back,min);if(!z||!f.p.includes(z.a)||!f.p.includes(z.b))return;const off=z.x.distanceTo(x.x);if(off<s*.02)found.push({y,m,z,off})}));
found.sort((a,b)=>a.off-b.off);for(const{y,m,z,off}of found){const via=[x.x],pts=[c.p,...via,y.p],segs=pts.slice(1).map((q,i)=>({a:pts[i],b:q,ends:[c,y]}));
if(segs.some(n=>lines.some(o=>!o.ends.includes(c)&&!o.ends.includes(y)&&near(n.a,n.b,o.a,o.b))))continue;
const tan=Math.tan(Math.acos(f.n.dot(g.n))/2);via.forEach(v=>v.ext=tan);c.nb[k]={c:y,k:m^1,via};y.nb[m]={c,k:k^1,via:[...via].reverse()};lines.push(...segs);break}})));}
/* built in reverse solving order (always solvable); prefers arrows that block earlier ones.
Hard levels look at many more candidates and favour ones that lock up free arrows and leave long lanes for later arrows to block. */
function place(all,max,hard,boss,extreme){const open=all.filter(c=>!c.a);let best,score=-1e9;
/* cells a few steps from an edge: arrows started here can cross to another side */
all.forEach(c=>{if(c.near===undefined)c.near=c.nb.some(n=>n&&(n.via||n.c.nb.some(m=>m&&(m.via||m.c.nb.some(o=>o&&o.via)))))});
const chain=cells=>{const set=new Set();cells.forEach(c=>(c.lanes||[]).forEach(a=>{set.add(a);a.dep.forEach(b=>set.add(b))}));return set.size},edgy=open.filter(c=>c.near);
for(let t=0,found=0;t<(boss===2?2500:hard?500:80)&&found<(boss===2?400:hard?120:20)&&open.length;t++){const h=R()<.75&&pick(edgy)||pick(open),k=R()*4|0,rayc=[];let c=h,ok=true,e;
while((e=c.nb[k])&&e.c.f===h.f){c=e.c;if(c.a)ok=false;rayc.push(c)}
const back=k^1,neck=h.nb[back];if(!ok||!neck||neck.c.a||neck.c.f!==h.f)continue;
const path=[h,neck.c],via=[neck.via],used=new Set([...path,...rayc]),len=boss===2?3+(R()*(max+4)|0):3+(R()*(max-2)|0);let cur=neck.c,dir=neck.k;
while(path.length<len){const o=[0,1,2,3].map(i=>cur.nb[i]&&{...cur.nb[i],i}).filter(n=>n&&!n.c.a&&!used.has(n.c));if(!o.length)break;
const room=n=>n.c.nb.filter(m=>m&&!m.c.a&&!used.has(m.c)).length,n=R()<.95&&o.find(n=>n.via)||hard&&R()<.45&&o.slice().sort((a,b)=>room(a)-room(b))[0]||R()<.4&&o.find(n=>n.i===dir)||pick(o);path.push(n.c);via.push(n.via);used.add(n.c);cur=n.c;dir=n.k}
let sc=path.reduce((v,c)=>v+c.ray*(hard?1:3)+.3,0)+R();
if(hard){const locks=new Set(path.flatMap(c=>(c.lanes||[]).filter(a=>!a.locked)));sc+=boss===1?rayc.length*5-locks.size*30:locks.size*14+rayc.length*2-(rayc.length?0:8);if(extreme&&!boss){const deep=Math.max(0,...path.flatMap(c=>(c.lanes||[]).map(a=>a.depth)));sc+=deep*9+rayc.length*3}if(boss===2)sc=chain(path)*100+locks.size*30+R()*20}
found++;if(sc>score)score=sc,best={path,via,k,rayc,holds:new Set(path.flatMap(c=>(c.lanes||[]).filter(a=>!a.locked))).size}}
return best}
/* place arrows until the target is reached or the surface is full */
function pack(out,cap){out.forEach((a,i)=>a.i=i);for(let grew=true;grew;){grew=false;for(const a of out){if(a.path.length>=cap)continue;
/* never into the lane of an arrow that leaves while this one is still there */
const n=a.path[a.path.length-1].nb.find(n=>n&&!n.c.a&&!(n.c.lanes||[]).some(b=>b.i>=a.i));if(!n)continue;a.path.push(n.c);a.via.push(n.via);n.c.a=a;(n.c.lanes||[]).forEach(b=>b.locked=true);grew=true}}return out}
function fill(all,total,max,hard,masters=0,extreme=false){const out=[];let made=0,used=0,tried=0;for(let miss=0;out.length<total&&miss<(hard?30:12);){
/* masters go in at intervals, so they turn up all through the solve: first gather targets, then drop the master on them */
let r=null,mode=0;if(made<masters){const at=all.length*(.34+made*.5/masters);
if(used>=at&&tried<20){const m=place(all,max,hard,2,extreme);tried++;if(m&&m.holds>=(tried<6?3:tried<12?2:1))r=m,r.boss=true,made++,tried=0;else mode=1}else if(used>=at-all.length*.05)mode=1}
if(!r)r=place(all,max,hard,mode,extreme);if(!r){miss++;continue}
used+=r.path.length;r.dep=new Set();r.depth=1+Math.max(0,...r.path.flatMap(c=>(c.lanes||[]).map(a=>a.depth)));r.path.forEach(c=>{c.a=r;(c.lanes||[]).forEach(a=>a.locked=true)});r.path.forEach(c=>(c.lanes||[]).forEach(a=>{r.dep.add(a);a.dep.forEach(b=>r.dep.add(b))}));r.rayc.forEach(c=>{c.ray++;(c.lanes||(c.lanes=[])).push(r)});out.push(r)}return hard?pack(out,max+7):out}

let result=[];
for(let l=1;l<=40;l++){
 seed=l*8317;const sp=spec(l);F=faces(SHAPES[sp[0]]);surface(sp[1]);
 const all=F.flatMap(f=>[...f.cells.values()]);
 const pack=fill(all,sp[2],l>=16?sp[3]+2:sp[3],l>=7,l>35?7+(l-36)%3:l>=21?3+(l-21)%3:l>=7?2+l%2:0,l>35);
 // Verify each board by reverse solving order, using original same-face blocker.
 const id=new Map(pack.map((a,i)=>[a,i]));
 const fId=new Map(F.map((f,i)=>[f,i]));
 let remaining=new Set(pack);
 function blockers(r){return r.rayc.map(c=>c.a).filter(x=>x&&x!==r&&remaining.has(x))}
 while(remaining.size){let found=[...remaining].find(a=>!blockers(a).length);if(!found)throw Error('Unsolvable '+l);remaining.delete(found)}
 if(!pack.length)throw Error('Empty level '+l);
 const cId=c=>[fId.get(c.f),c.i,c.j];
 const vector=v=>[v.x,v.y,v.z,...(v.ext?[v.ext]:[])];
 let level={shape:sp[0],size:sp[1],arrows:pack.map(r=>({path:r.path.map(cId),via:r.via.map(v=>v?v.map(vector):null),k:r.k,boss:!!r.boss}))};
 result.push(level);fs.writeFileSync('levels.json',JSON.stringify(result)+'\n');
 console.log(l,sp[0],pack.length,'arrows, solvable');
}
