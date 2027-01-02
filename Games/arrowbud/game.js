
const $=i=>document.getElementById(i),V=(x,y,z)=>new THREE.Vector3(x,y,z),R=Math.random;
const restored=config.saved;
let save={top:restored?.top??1,stars:Object.fromEntries((restored?.stars??Array(40).fill(0)).map((v,i)=>[i+1,v])),sfx:restored?.sfx??true,music:restored?.music??true,buzz:restored?.buzz??true};
let sdk=null,screen='home',paused=true,rewardPending=false,scheduled=[];
const delay=(fn,ms)=>scheduled.push({fn,seconds:ms/1000});
const inputReady=()=>!paused&&!rewardPending;

const UNLOCK_ALL=true; /* testing: set to false to lock levels again */
// Fixed-length bitset keeps checkpoints below the shared SDK message limit.
const encodeRemoved=()=>{const bits=Array(Math.ceil(count/4)).fill(0);for(const id of removed)bits[id>>2]|=1<<(id&3);return bits.map(v=>v.toString(16)).join('')};
function checkpoint(){
 const inGame=screen==='game';
 return {top:save.top,stars:Array.from({length:40},(_,i)=>save.stars[i+1]||0),sfx:save.sfx,music:save.music,buzz:save.buzz,
 screen,level:inGame?level:save.top,removed:inGame?encodeRemoved():'',hearts:inGame?hearts:3,hints:inGame?hints:3,
 usedLife:inGame?usedLife:false,usedHint:inGame?usedHint:false,elapsed:inGame?Math.min(86400000,Math.round(elapsed*1000)):0,
 rotation:inGame?G.quaternion.toArray().map(v=>+v.toFixed(6)):[0,0,0,1],zoom:inGame?+zoom.toFixed(4):1};
}
const keep=()=>{if(sdk)sdk.save(checkpoint())};

/* audio: soft mallet notes and a slow pad */
let ac;
function tone(f,d=.5,v=.12,at=0,type='sine'){if(!ac||paused)return;const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.02+(d>2?1:0),d/3));g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}
const sfx=(...a)=>save.sfx&&tone(...a),NOTES=[523,587,659,784,880,1047,1175,1319];
let chord=0;setInterval(()=>{if(ac&&save.music&&!document.hidden&&!paused&&!rewardPending)[[131,196,330],[110,165,262],[87,175,220],[98,196,294]][chord++%4].forEach(f=>tone(f,5,.025))},4500);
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
function surface(s){F.forEach(f=>{f.axes=[f.u,f.u.clone().negate(),f.w,f.w.clone().negate()];f.cells=new Map();
const q=f.loc=f.p.map(p=>{const d=p.clone().sub(f.o);return[d.dot(f.u),d.dot(f.w)]}),off=[0,1].map(k=>{const v=q.map(a=>a[k]),lo=Math.min(...v),span=Math.max(...v)-lo;return lo+(span-(Math.max(1,Math.round(span/s))-1)*s)/2});
for(let i=0;i<30;i++)for(let j=0;j<30;j++){const x=off[0]+i*s,y=off[1]+j*s;if(q.every((a,k)=>{const b=q[(k+1)%q.length],dx=b[0]-a[0],dy=b[1]-a[1];return(dx*(y-a[1])-dy*(x-a[0]))/Math.hypot(dx,dy)>s*.4}))f.cells.set(K(i,j),{f,i,j,a:null,ray:0,nb:[],p:f.o.clone().addScaledVector(f.u,x).addScaledVector(f.w,y)})}});
F.forEach(f=>f.cells.forEach(c=>D.forEach((e,k)=>{const n=c.f.cells.get(K(c.i+e[0],c.j+e[1]));if(n)c.nb[k]={c:n,k}})));
}
/* 3D */
let ren;
try{ren=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true,alpha:true});ren.setPixelRatio(Math.min(devicePixelRatio,1.5));}
catch(error) {window.ReactNativeWebView.postMessage(JSON.stringify({sessionId:config.sessionId,gameId:config.gameId,protocol:config.protocol,messageId:'1',type:'GAME_ERROR',payload:{}}));throw error;}

const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,1,.1,60),ray=new THREE.Raycaster();
scene.add(new THREE.HemisphereLight(0xffffff,0xc3d3f5,.95));const sun=new THREE.DirectionalLight(0xffffff,.25);sun.position.set(2,3,4);scene.add(sun);
let G,solid,S,arrows=[],F=[],zoom=1;
function resize(){const w=innerWidth,h=innerHeight;ren.setSize(w,h);cam.aspect=w/h;cam.position.z=Math.max(6.8,5.2/cam.aspect)*zoom;cam.updateProjectionMatrix();$('fx').width=w;$('fx').height=h}
addEventListener('resize',resize);resize();
function dispose(o){o.geometry?.dispose();o.material?.dispose();}
function build(board){if(G){scene.remove(G);G.traverse(dispose);}G=new THREE.Group();scene.add(G);S=board.size;F=faces(SHAPES[board.shape]);arrows=[];
const tri=[];F.forEach(f=>{for(let i=1;i<f.p.length-1;i++)[f.p[0],f.p[i],f.p[i+1]].forEach(p=>tri.push(p.x,p.y,p.z));G.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(f.p),new THREE.LineBasicMaterial({color:0x9db4e8})))});
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(tri,3));g.computeVertexNormals();
solid=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0xffffff,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));G.add(solid);
surface(S);
for(const [id,row] of board.arrows.entries()){
const r={path:row.path.map(([f,i,j])=>F[f].cells.get(K(i,j))),via:row.via.map(v=>v?.map(([x,y,z,ext])=>{const p=V(x,y,z);if(ext)p.ext=ext;return p})),k:row.k,boss:row.boss};
const head=r.path[0],segs=[],add=(p,q,f)=>segs.push({p,q,f,l:p.distanceTo(q)});
for(let i=r.path.length-1;i>0;i--){const from=r.path[i],to=r.path[i-1],via=r.via[i-1];if(via){const pts=[from.p,...[...via].reverse(),to.p];for(let j=1;j<pts.length;j++)add(pts[j-1],pts[j],pts[j-1].in||pts[j].in||(j===1?from.f:to.f))}else add(from.p,to.p,to.f)}
const L=segs.reduce((v,x)=>v+x.l,0);add(head.p,head.p.clone().addScaledVector(head.f.axes[r.k],12),head.f);
const a={id,f:head.f,head,k:r.k,cells:r.path,segs,L,total:segs.reduce((v,x)=>v+x.l,0),col:COL[id%6],t:0,boss:r.boss};
a.m=[[0xc5d3ee,.008],[a.col,.018]].map(([c,lift])=>{const m=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:c,side:2}));m.lift=lift;m.frustumCulled=false;G.add(m);return m});
r.path.forEach(c=>c.a=a);arrows.push(a);draw(a)}
F.forEach(f=>f.done=![...f.cells.values()].some(c=>c.a))}
function draw(a){const line=[];let at=0;const end=Math.min(a.t+a.L,a.total);
a.segs.forEach(g=>{const x=Math.max(a.t,at),y=Math.min(end,at+g.l);if(y-x>1e-4)line.push({f:g.f,p:g.p.clone().lerp(g.q,(x-at)/g.l),q:g.p.clone().lerp(g.q,(y-at)/g.l),pe:x-at<1e-4&&g.p.ext,qe:at+g.l-y<1e-4&&g.q.ext});at+=g.l});
a.m.forEach((m,layer)=>{const o=[],w=S*(layer?.13:.18),put=(f,...v)=>v.forEach(v=>o.push(v.x+f.n.x*m.lift,v.y+f.n.y*m.lift,v.z+f.n.z*m.lift));
const disc=(f,p)=>{for(let k=0;k<8;k++){const r=j=>p.clone().addScaledVector(f.u,w*Math.cos(j*Math.PI/4)).addScaledVector(f.w,w*Math.sin(j*Math.PI/4));put(f,p,r(k),r(k+1))}};
line.forEach(({f,p,q,pe,qe})=>{const d=q.clone().sub(p).normalize(),side=d.clone().cross(f.n).multiplyScalar(w),P0=p.clone().addScaledVector(d,-(pe||0)*m.lift),Q0=q.clone().addScaledVector(d,(qe||0)*m.lift),A=P0.clone().add(side),B=P0.clone().sub(side),C=Q0.clone().add(side),E=Q0.clone().sub(side);put(f,A,B,C,B,E,C);if(a.t>0){const up=f.n.clone().multiplyScalar(w*.8);put(f,P0.clone().add(up),P0.clone().sub(up),Q0.clone().add(up),P0.clone().sub(up),Q0.clone().sub(up),Q0.clone().add(up))}if(!pe)disc(f,p);if(!qe)disc(f,q)});
if(line.length){const{f,p,q}=line[line.length-1],sink=Math.max(0,Math.min(1,(a.total-a.t)/(S*1.6))),dir=q.clone().sub(p).normalize(),side=dir.clone().cross(f.n).multiplyScalar(w*2.7*sink);put(f,q.clone().addScaledVector(dir,S*.38*sink),q.clone().add(side),q.clone().sub(side))}
m.geometry.dispose();m.geometry.setAttribute('position',new THREE.Float32BufferAttribute(o,3))})}
/* home screen: the level 21 shape, turning, centred between the badges and the Play button */
function showcase(dt){G.rotation.y+=dt*.35;G.rotation.x=.45;
const top=$('hl').offsetTop+$('hl').offsetHeight,bot=$('play').offsetTop,ppu=innerHeight/2/(cam.position.z*Math.tan(20*Math.PI/180));
if(bot>top){G.scale.setScalar(Math.max(20,Math.min((bot-top)/2,innerWidth*.46))/(1.75*ppu));G.position.y=(innerHeight/2-(top+bot)/2)/ppu}}
/* rules */
let bosses=0,elapsed=0,took=0,count=0,level=1,hearts,hints,usedLife,usedHint,combo,busy,playing=false,hinted,anim=[],removed=new Set();
function blocker(a){let c=a.head,n=0,e;while((e=c.nb[a.k])&&e.c.f===a.f){c=e.c;if(c.a&&c.a!==a)return{free:n,by:c.a};n++}return null}
function banner(t,icon='',col='var(--grape)'){const m=$('msg');m.innerHTML=(icon?'<span>'+icon+'</span>':'')+'<b></b>';m.lastChild.textContent=t;m.style.setProperty('--w',col);m.className='';void m.offsetWidth;m.className='go'}
const PRAISE={5:['GOOD!','👍','#1e86ff'],10:['GREAT!','🌟','#17b8a6'],16:['BRILLIANT!','💎','#d63cf0'],24:['AMAZING!','🔥','#ff7a1a'],34:['UNSTOPPABLE!','🚀','#ff2d6f']};
let tapAt=[innerWidth/2,innerHeight/2];
function glowScreen(c){const g=$('glow');g.style.setProperty('--w',c);g.className='';void g.offsetWidth;g.className='go'}
function clap(){const e=document.createElement('i');e.className='clap';e.textContent='👏';e.style.left=tapAt[0]+'px';e.style.top=tapAt[1]+'px';document.body.append(e);setTimeout(()=>e.remove(),900)}
/* returns true when it has spoken */
function cheer(n){const p=PRAISE[n]||(n>34&&n%12==10&&PRAISE[[10,16,24,34][(n/12|0)%4]]);if(!p)return false;banner(p[0],p[1],p[2]);clap();glowScreen(p[2]);burst(n>15?90:45);[0,2,4,7].forEach((v,i)=>sfx(NOTES[v]*(n>15?2:1),.5,.09,i*.07));return true}
function shake(){for(const[id,c]of[['gl','shake'],['flash','on']]){const e=$(id);e.classList.remove(c);void e.offsetWidth;e.classList.add(c)}}
function hud(){$('lv').textContent='Level '+level;$('hp').textContent='❤️'.repeat(hearts)+'🤍'.repeat(Math.max(0,3-hearts));$('left').textContent='➤ '+arrows.length+' left'+(bosses?'  ·  🦅 '+(bosses-arrows.filter(a=>a.boss).length)+'/'+bosses:'');
$('hb').textContent=hints?'💡 '+hints:usedHint?'💡 0':'▶ +2 💡';$('hb').disabled=!hints&&usedHint}
function tap(a){if(!inputReady()||busy||a.gone||a.bump||$('pop').style.display==='flex')return;const b=blocker(a);if(hinted===a)hinted=null;
if(!b){const held=a.boss?arrows.filter(x=>x!==a&&blocker(x)):[];a.gone=true;removed.add(a.id);a.cells.forEach(c=>c.a=null);arrows=arrows.filter(x=>x!==a);sfx(NOTES[combo++%8],.6,.13);sfx(NOTES[(combo+1)%8]*2,.3,.03,.05);
anim.push(dt=>{a.t+=dt*(1.1+a.t*2.2);draw(a);if(a.t<a.total)return true;a.m.forEach(m=>{G.remove(m);dispose(m)});return false});
if(a.boss){const n=held.filter(x=>!blocker(x)).length;banner(n?'EAGLE EYE! +'+n:'EAGLE EYE!','🦅','#1e86ff');clap();glowScreen('#1e86ff');burst(90);[0,3,5,7].forEach((v,i)=>sfx(NOTES[v],.8,.14,i*.09))}
if(!a.boss&&arrows.length&&cheer(combo))a.praised=true;
hud();const cleared=F.filter(f=>!f.done&&![...f.cells.values()].some(c=>c.a));cleared.forEach(f=>f.done=true);if(cleared.length&&arrows.length){if(!a.boss&&!a.praised)banner('Side cleared!','✨');burst(70);[2,4,7].forEach((n,i)=>sfx(NOTES[n],.7,.12,i*.08))}if(level==1)$('tip').textContent=arrows.length>6?'Nice! Drag to turn the cube and find more free arrows.':'A blocked arrow costs one heart. Look where it points!';
if(!arrows.length){busy=true;recordWin();celebrate()}keep()}
else{a.bump=true;combo=0;hearts--;sfx(330,.18,.22,0,'triangle');sfx(220,.35,.25,.13,'triangle');shake();if(save.buzz&&navigator.vibrate)navigator.vibrate([90,50,140]);const reach=b.free*S+S*.3,by=b.by;let w=0;by.m[1].material.color.set(0xff2d4f);anim.push(dt=>{w+=dt;if(w<.9)return true;if(!by.gone)by.m[1].material.color.set(by.col);return false});let e=0;a.m[1].material.color.set(0xff2d4f);
anim.push(dt=>{e+=dt*3;a.t=Math.sin(Math.min(e,1)*Math.PI)*reach;draw(a);if(e<1.6)return true;a.t=0;a.bump=false;draw(a);a.m[1].material.color.set(a.col);return false});hud();if(!hearts){busy=true;delay(lose,800)}keep()}}
function hint(){if(!inputReady()||busy)return;if(!hints){if(!usedHint)ad('hint',()=>{usedHint=true;hints=2;hud();keep()});return}
if(hinted&&!hinted.gone)return;const a=arrows.find(x=>!blocker(x));if(!a)return;hints--;glow(a);G.userData.face=a.f.n;hud();keep()}
function glow(a){hinted=a;let e=0;anim.push(dt=>{e+=dt;if(hinted!==a){if(!a.gone)a.m[1].material.color.set(a.col);return false}a.m[1].material.color.set(Math.sin(e*8)>0?0xffb300:a.col);return true})}
function start(l,fromSave=null){
 $('msg').className='';level=l;hearts=fromSave?.hearts??3;hints=fromSave?.hints??3;usedLife=fromSave?.usedLife??false;usedHint=fromSave?.usedHint??false;busy=false;combo=0;hinted=null;anim=[];scheduled=[];bits=[];removed=new Set();zoom=fromSave?.zoom??1;resize();
 const sp=levels[l-1];build(sp);elapsed=(fromSave?.elapsed??0)/1000;lastSaved=elapsed;count=arrows.length;bosses=arrows.filter(a=>a.boss).length;
 G.rotation.set(.45,-.65,0);
 if(fromSave){G.quaternion.fromArray(fromSave.rotation).normalize();
  const gone=fromSave.removed;
  for(const a of arrows){if((parseInt(gone[a.id>>2]||'0',16)>>(a.id&3))&1){removed.add(a.id);a.gone=true;a.cells.forEach(c=>c.a=null);a.m.forEach(m=>{G.remove(m);dispose(m)})}}
  arrows=arrows.filter(a=>!a.gone);F.forEach(f=>f.done=![...f.cells.values()].some(c=>c.a));
 }
 playing=true;close();show('game');hud();
 $('tip').textContent=bosses?'🦅 '+bosses+' master arrows are holding others. Can you spot them?':l==1?'Tap the blinking arrow. Its path is clear, so it flies away.':l==4||l==7||l==21||l==36?'New challenge: '+sp.shape+', '+arrows.length+' arrows.':'';
 if(!arrows.length){busy=true;took=elapsed*1000;win()}else if(!hearts){busy=true;lose()}else if(l===1&&!fromSave){const a=arrows.filter(x=>!blocker(x)).sort((x,y)=>y.f.n.clone().applyQuaternion(G.quaternion).z-x.f.n.clone().applyQuaternion(G.quaternion).z)[0];if(a)glow(a)}
 keep();
}
/* screens */
function show(id){screen=id;document.querySelectorAll('.s').forEach(e=>e.classList.toggle('on',e.id==id));$('gl').style.display=id=='map'?'none':'';if(id!='game')$('tip').textContent=''}
function home(){playing=false;anim=[];scheduled=[];bits=[];zoom=1;resize();build({...levels[20],arrows:levels[20].arrows.slice(0,48)});G.rotation.set(.45,-.65,0);$('play').innerHTML='▶ PLAY<small>Level '+save.top+'</small>';$('hs').textContent='⭐ '+total();$('hl').textContent='🏆 Level '+save.top;show('home');keep()}
function map(){playing=false;anim=[];scheduled=[];bits=[];show('map');$('total').textContent='⭐ '+total()+' / 120';const p=$('path');p.innerHTML='';
for(let l=1;l<=40;l++){const h={1:'Warm-up',4:'Hard',7:'New shapes',21:'Master',36:'Extreme'}[l];if(h)p.insertAdjacentHTML('beforeend','<h3>'+h+'</h3>');
const b=document.createElement('button');const locked=!UNLOCK_ALL&&l>save.top;b.className='node '+(l<save.top?'g':l==save.top?'y now':'');b.disabled=locked;b.style.translate=Math.sin(l*.9)*100+'px';b.innerHTML=(locked?'🔒':l)+'<small>'+'★'.repeat(save.stars[l]||0)+'</small>';b.onclick=()=>start(l);p.append(b)}
p.querySelector('.now')?.scrollIntoView({block:'center'});keep()}
let acts={};
function popup(html,btns,top=''){acts={};$('card').innerHTML=top+'<div class="card">'+html+'</div><div class="acts">'+btns.map(([t,c,fn],i)=>{acts['p'+i]=fn;return`<button class="${c} big" data-a="p${i}">${t}</button>`}).join('')+'</div>';$('pop').style.display='flex';$('pop').scrollTop=0}
/* Bloomy, the game's own flower mascot */
const mascot=sad=>`<svg class="mascot" viewBox="-60 -60 120 120">${[0,1,2,3,4,5,6,7].map(i=>`<ellipse cy="-36" rx="15" ry="21" transform="rotate(${i*45})" fill="${['#ff5c7a','#7b61ff','#17b8a6','#1e86ff'][i%4]}" stroke="#fff" stroke-width="3"/>`).join('')}<circle r="33" fill="#ffc53d" stroke="#fff" stroke-width="4"/><g fill="#27315c"><circle cx="-11" cy="-7" r="5"/><circle cx="11" cy="-7" r="5"/></g><g fill="#fff"><circle cx="-9" cy="-9" r="1.8"/><circle cx="13" cy="-9" r="1.8"/></g><path d="${sad?'M-12 18Q0 6 12 18':'M-15 6Q0 30 15 6Z'}" fill="${sad?'none':'#c4324f'}" stroke="#27315c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const star=(on,i)=>{const d='M50 8L62 35L92 38L70 59L76 88L50 73L24 88L30 59L8 38L38 35Z',j='stroke-linejoin="round"';return`<svg class="star" style="animation-delay:${.35+i*.3}s" viewBox="0 0 100 104"><path d="${d}" transform="translate(0 6)" fill="${on?'#d98200':'#8f97a8'}" stroke="${on?'#d98200':'#8f97a8'}" stroke-width="14" ${j}/><path d="${d}" fill="url(#${on?'gold':'grey'})" stroke="url(#${on?'gold':'grey'})" stroke-width="14" ${j}/><path d="${d}" fill="none" stroke="#fff" stroke-width="3" ${j}/></svg>`};
const starRow=n=>'<div class="stars">'+[0,1,2].map(i=>star(i<n,i)).join('')+'</div>';
const total=()=>Object.values(save.stars).reduce((a,b)=>a+b,0);
function about(){popup(`<h2>About</h2><p>Arrowbud is a 3D puzzle. Turn the shape and tap the arrows whose way is clear. A blocked arrow costs a heart. Only arrows ahead on the same side can block it.</p><div class="dev"><div class="ava">MF</div><h3 style="margin:0">Muhammad Farooq</h3><p>AI Product Engineer<br>Indie Games · Web &amp; Python Developer</p><p>in @mdfarooq17</p></div>`,[['Close','b',close]])}
const close=()=>$('pop').style.display='none';
/* Only the host can authorize test rewards; no independent ad or sponsor UI. */
function ad(reason,done){
 if(!inputReady()||!sdk)return;
 rewardPending=true;const was=busy;busy=true;
 sdk.requestTestReward(reason,ok=>{rewardPending=false;busy=was;if(ok){close();busy=false;done();sfx(880,.7)}});
}
function afterLevel(l,next){close();next()}
function recordWin(){const st=Math.max(1,Math.min(3,hearts));save.stars[level]=Math.max(st,save.stars[level]||0);if(level<=save.top)save.top=Math.max(save.top,Math.min(40,level+1));}
function celebrate(){took=elapsed*1000;banner(hearts==3?'Perfect!':'Bloomed!');const l=level;[0,1,2,3,4,5,6,7,5,7].forEach((n,i)=>sfx(NOTES[n],.8,.13,i*.11));
for(let i=0;i<8;i++)delay(()=>{if(level==l&&playing){burst(70,R()*innerWidth,innerHeight*(.2+R()*.4));sfx(pick(NOTES)*2,.4,.05)}},i*280);
let e=0;anim.push(dt=>{e+=dt;G.rotation.y+=dt*7*Math.max(0,1-e/2.4);G.scale.setScalar(1+.14*Math.max(0,Math.sin(e*7))*Math.max(0,1-e/1.5));return e<2.4});
delay(()=>{if(level==l&&playing&&busy)win()},2600)}
function win(){const l=level,st=Math.max(1,Math.min(3,hearts));recordWin();keep();
const sec=Math.round(took/1000),time=String(sec/60|0).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'),score=count*50+hearts*500+hints*100;
const stat=(k,v)=>`<div>${k}<b>${v}</b></div>`,go=()=>afterLevel(l,()=>start(l+1));
popup(`<h2>${l==40?'All levels done!':st==3?'Perfect Win!':'Level Clear!'}</h2>${starRow(st)}<div class="stats">${stat('Difficulty',l<4?'Warm-up':l<7?'Hard':l<21?'Tricky':l<36?'Master':'Extreme')}${stat('Time',time)}${stat('Score',score)}${stat('Level',l)}</div>`,
[...(l<40?[[`Next Level<small>Level ${l+1}</small>`,'b',go]]:[]),['Map','y',()=>afterLevel(l,map)]],mascot());
for(let i=0;i<st;i++)delay(()=>{if($('pop').style.display!='none'&&level==l){sfx(NOTES[2+i*2],.6,.16);burst(30,innerWidth/2+(i-1)*90,innerHeight*.4)}},600+i*300)}
function lose(){sfx(220,.6);sfx(175,.9,.1,.2);popup(`<h2>Out of hearts</h2>${starRow(0)}<p>So close! ${arrows.length} arrows left.</p>`,[...(usedLife?[]:[['Extra hearts (test)','y',()=>ad('revive',()=>{usedLife=true;hearts=3;hud();keep()})]]),['Try again','g',()=>start(level)],['Map','b',()=>{close();map()}]],mascot(true))}
function settings(){const keys=[['sfx','🔊 Sound effects'],['music','🎵 Calm music'],['buzz','📳 Vibration']];
popup('<h2>Settings</h2>'+keys.map(([k,n])=>`<div class="row">${n}<button class="${save[k]?'g':'r'}" data-a="t_${k}">${save[k]?'ON':'OFF'}</button></div>`).join(''),[['Home','y',()=>{close();home()}],['Close','b',close]]);
keys.forEach(([k])=>acts['t_'+k]=()=>{save[k]=!save[k];keep();settings()})}
addEventListener('click',e=>{if(!inputReady())return;const b=e.target.closest('[data-a]');if(!b)return;const k=b.dataset.a;sfx(660,.15,.07);({play:()=>start(save.top),map,home,about,set:settings,hint,retry:()=>start(level),...acts})[k]?.()});
addEventListener('pointerdown',()=>{if(!inputReady())return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();void ac.resume().catch(()=>{});}catch{}});
/* drag, pinch, tap */
const pts=new Map();let moved=0,pinch=0;const c=$('gl');
c.onpointerdown=e=>{if(!inputReady()||!playing||busy)return;c.setPointerCapture(e.pointerId);if(!pts.size)moved=0;pts.set(e.pointerId,[e.clientX,e.clientY]);pinch=0};
const setZoom=z=>{zoom=Math.min(1.3,Math.max(.45,z));resize()};
c.onwheel=e=>{if(inputReady()&&playing&&!busy){setZoom(zoom+e.deltaY*.001);keep();e.preventDefault()}};
c.onpointermove=e=>{const p=pts.get(e.pointerId);if(!p||!playing||!inputReady()||busy)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];pts.set(e.pointerId,[e.clientX,e.clientY]);moved+=Math.abs(dx)+Math.abs(dy);
if(pts.size>1){moved=99;const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)setZoom(zoom*pinch/d);pinch=d}
else{G.userData.face=null;G.rotateOnWorldAxis(V(0,1,0),dx*.009);G.rotateOnWorldAxis(V(1,0,0),dy*.009)}};
c.onpointercancel=e=>{pts.delete(e.pointerId);if(!pts.size)keep()};
c.onpointerup=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);tapAt=[e.clientX,e.clientY];if(!inputReady()||!playing||busy||pts.size)return;if(moved>9){keep();return;}ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam);const hit=ray.intersectObject(solid)[0];if(!hit)return;
const q=G.worldToLocal(hit.point.clone()),f=F.find(f=>Math.abs(f.n.dot(q.clone().sub(f.o)))<.01);if(!f)return;q.sub(f.o);q.add(f.o);let best,bd=S*.85;
f.cells.forEach(c=>{if(!c.a)return;const d=c.p.distanceTo(q);if(d<bd)bd=d,best=c.a});if(best)tap(best)};
/* confetti and loop */
const fx=$('fx').getContext('2d');let bits=[];
function burst(n,x=innerWidth/2,y=innerHeight*.45){for(let i=0;i<n;i++)bits.push({x,y,vx:(R()-.5)*12,vy:-R()*11,l:1.6,c:pick(['#ffc53d','#ff5c7a','#17b8a6','#7b61ff'])})}
let prev=0,lastSaved=0,renderKey="";function loop(t){const dt=Math.min(.05,(t-prev)/1000);prev=t;
 if(paused||document.hidden){requestAnimationFrame(loop);return;}
 if(playing&&!busy&&$('pop').style.display!=='flex'){elapsed+=dt;if(elapsed-lastSaved>=5){lastSaved=elapsed;keep()}}
 const due=scheduled.filter(a=>(a.seconds-=dt)<=0);scheduled=scheduled.filter(a=>a.seconds>0);due.forEach(a=>a.fn());
 const run=anim;anim=[];anim=run.filter(f=>f(dt)).concat(anim);
if(screen==='home')showcase(dt);
else if(playing&&G.userData.face){const want=new THREE.Quaternion().setFromUnitVectors(G.userData.face,V(0,0,1));G.quaternion.slerp(want,dt*5);if(G.quaternion.angleTo(want)<.03)G.userData.face=null}
fx.clearRect(0,0,innerWidth,innerHeight);bits=bits.filter(b=>(b.l-=dt)>0);bits.forEach(b=>{b.x+=b.vx;b.y+=b.vy;b.vy+=.35;fx.fillStyle=b.c;fx.fillRect(b.x,b.y,8,5+4*Math.sin(b.l*20))});
const key=screen+':'+level+':'+G.uuid+':'+count+':'+arrows.length+':'+hearts+':'+G.quaternion.toArray().join(',')+':'+zoom+':'+innerWidth+':'+innerHeight;if(screen!=='map'&&(run.length||anim.length||renderKey!==key)){ren.render(scene,cam);renderKey=key}requestAnimationFrame(loop)}
// No standalone app-open hooks or direct Android ad bridge. Host controls lifecycle.
if(restored?.screen==='game')start(restored.level,restored);else{home();if(restored?.screen==='map')map();}
ren.render(scene,cam);
sdk=window.IQPlayBox(config,{pause(value){
 paused=value;document.body.inert=value;pts.clear();
 if(value){if(ac)void ac.suspend().catch(()=>{});}else if(ac)void ac.resume().catch(()=>{});
}});
document.body.inert=true;
keep();
requestAnimationFrame(loop);
