
const $=id=>document.getElementById(id),cv=$('cv'),g=cv.getContext('2d'),colors=['#ed4754','#299de9','#25c56a','#ffc52d','#a764e7','#ff8731','#12c6ce','#ed69ae','#9a694c','#6373de'];let sdk=null,hostPaused=true,rewardPending=false,epoch=0,records=Object.fromEntries((config.saved?.stars??'0'.repeat(100)).split('').map((s,i)=>[i+1,Number(s)])),unlocked=Math.min(100,Math.max(1,Object.entries(records).reduce((n,[i,s])=>s?Math.max(n,+i+1):n,1))),level=1,vehicles=[],queue=[],slots=[],extra=false,score=0,done=0,total=0,wrong=0,active=false,paused=false,last=0,particles=[],boarding=0,finish=0,sound=config.saved?.sound??true;const B={x:72,y:340,w:336,h:292};let seed=1;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}function home(){epoch++;active=false;paused=false;$('modal').classList.add('hide');$('game').classList.add('hide');$('home').classList.remove('hide');$('play').textContent='PLAY LEVEL '+unlocked;$('play').onclick=()=>start(unlocked);$('levels').innerHTML='';for(let i=1;i<=100;i++){let b=document.createElement('button');b.disabled=false;b.setAttribute('aria-label','Level '+i+(records[i]?', '+records[i]+' stars':''));b.className=i===unlocked?'gold':records[i]?'green':'';b.innerHTML=i+'<br><small style="color:inherit">'+(records[i]?'★'.repeat(records[i]):'▶')+'</small>';b.onclick=()=>start(i);$('levels').append(b)}save()}
function generate(l){seed=l*9137+11;let n=l<=5?5+Math.round((l-1)*1.75):l<=10?12+2*(l-5):l<=20?22+Math.round((l-10)*1.6):l<=30?38+Math.round((l-20)*1.7):Math.min(120,55+Math.round((l-30)*.93));let nc=l<=2?2:l<=5?3:l<=10?4:l<=15?5:l<=25?6:l<=40?7:l<=80?8:10;let cols=Math.ceil(Math.sqrt(n*1.25)),rows=Math.ceil(n/cols),cw=B.w/cols,ch=B.h/rows;let cells=[];for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)cells.push({x,y});shuffle(cells);cells=cells.slice(0,n);let remaining=cells.slice(),order=[];while(remaining.length){let options=[];for(let c of remaining){let ds=[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>!remaining.some(o=>o!==c&&(dx?o.y===c.y&&(o.x-c.x)*dx>0:o.x===c.x&&(o.y-c.y)*dy>0)));if(ds.length)options.push([c,ds])}let [c,ds]=options[Math.floor(rand()*options.length)],d=ds[Math.floor(rand()*ds.length)];remaining.splice(remaining.indexOf(c),1);let cap=[4,6,8][Math.floor(rand()*3)],color=Math.floor(rand()*nc);order.push({id:order.length,x:B.x+(c.x+.5)*cw,y:B.y+(c.y+.5)*ch,dx:d[0],dy:d[1],a:Math.atan2(d[1],d[0]),len:Math.min(54,Math.min(cw,ch)*(.48+cap*.055)),wid:Math.min(25,Math.min(cw,ch)*.48),cap,color,filled:0,state:'lot',hit:0})}let q=[];for(let i=0;i<order.length;){let batch=order.slice(i,i+(l<4?1:l<11?2:3));i+=batch.length;let chunks=batch.map(v=>Array(v.cap).fill(v.color));if(l>5){while(chunks.some(a=>a.length)){let a=chunks.filter(a=>a.length);let c=a[Math.floor(rand()*a.length)];q.push(...c.splice(0,Math.min(c.length,2+Math.floor(rand()*3))))}}else chunks.forEach(a=>q.push(...a))}return [order,q]}
function start(l){epoch++;level=l;[vehicles,queue]=generate(l);total=queue.length;slots=Array(4).fill(null);extra=false;score=done=wrong=0;hearts=3;heartUsed=false;hitPending=false;particles=[];boarding=finish=0;shift=0;lastPaint=0;wasMoving=false;active=true;paused=false;$('modal').classList.add('hide');$('home').classList.add('hide');$('game').classList.remove('hide');document.querySelector?.('main')?.scrollTo(0,0);$('title').innerHTML='LEVEL '+l+'<small>'+ (l<=5?'Easy':l<=10?'Medium':l<=20?'Hard':l<=30?'Complex':'Super Hard')+'</small>';last=performance.now();draw();save()}
function rr(x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}function text(t,x,y,size=15,c='#34445b'){g.fillStyle=c;g.font='900 '+size+'px system-ui';g.textAlign='center';g.fillText(t,x,y)}function car(v,x,y,a,scale=1){g.save();g.translate(x,y);g.rotate(a);g.scale(scale,scale);let l=v.len,w=v.wid,c=colors[v.color];rr(-l/2+2,-w/2+5,l,w,5,'#34445b40');for(let xx of [-l*.3,l*.27])for(let yy of [-w*.56,w*.38])rr(xx-3,yy,7,w*.19,2,'#26313e');let paint=g.createLinearGradient(0,-w/2,0,w/2);paint.addColorStop(0,"#ffffff");paint.addColorStop(.17,c);paint.addColorStop(.75,c);paint.addColorStop(1,"#24394e");rr(-l/2,-w/2,l,w,Math.min(v.cap===4?w*.42:v.cap===6?w*.23:w*.12,9),paint);if(v.cap===4){rr(-l*.32,-w*.34,l*.20,w*.68,3,'#b8d9ec');rr(l*.36,-w*.32,l*.12,w*.64,2,c)}else if(v.cap===6){rr(-l*.42,-w*.35,l*.16,w*.7,2,'#344e67');rr(-l*.22,-w*.36,l*.35,w*.12,1,'#344e67')}else{for(let j=0;j<4;j++){rr(-l*.43+j*l*.15,-w*.43,l*.11,w*.15,1,'#344e67');rr(-l*.43+j*l*.15,w*.28,l*.11,w*.15,1,'#344e67')}}rr(l*.40,-w*.32,l*.07,w*.18,2,"#fff4b5");rr(l*.40,w*.14,l*.07,w*.18,2,"#fff4b5");rr(-l/2+2,-w/2+2,l-4,w*.18,3,'#ffffff65');rr(l*.23,-w*.36,l*.15,w*.72,3,'#bce6f8');rr(-l*.43,-w*.32,l*.09,w*.64,2,'#304d68');if(v.cap>4){for(let i=0;i<v.cap/2-1;i++)rr(-l*.29+i*l*.13,w*.29,l*.09,w*.12,1,'#344e67')}g.strokeStyle='white';g.lineWidth=Math.max(1.5,w*.12);g.lineCap='round';g.beginPath();g.moveTo(-l*.16,0);g.lineTo(l*.13,0);g.lineTo(l*.02,-w*.22);g.moveTo(l*.13,0);g.lineTo(l*.02,w*.22);g.stroke();g.restore();if(v.state==='lot'||v.state==='waiting'){let z=Math.max(8,Math.min(12,w*.48));rr(x-z*.62,y+w*.35,z*1.24,z+2,3,'#26394ee8');text(String(v.cap),x,y+w*.35+z,z,'white')}}
function person(x,y,c,t){g.fillStyle='#52627b25';g.beginPath();g.ellipse(x,y+7,7,3,0,0,7);g.fill();rr(x-5,y-3,10,12,4,colors[c]);g.fillStyle=colors[c];g.beginPath();g.arc(x,y-7,7,0,7);g.fill();g.fillStyle='#ffffff65';g.beginPath();g.arc(x-2,y-9,2.5,0,7);g.fill()}
function blocker(v){return vehicles.filter(o=>o!==v&&o.state==='lot'&&(v.dx?Math.abs(o.y-v.y)<1&&(o.x-v.x)*v.dx>0:Math.abs(o.x-v.x)<1&&(o.y-v.y)*v.dy>0)).sort((a,b)=>Math.hypot(a.x-v.x,a.y-v.y)-Math.hypot(b.x-v.x,b.y-v.y))[0]}function blocked(v){return !!blocker(v)}function standX(i){return 64+i*88}
function traffic(){return vehicles.some(v=>v.state==='travel'||v.state==='depart')}
function route(v){let x=v.tx??v.x,y=v.ty??v.y,ex=v.dx>0?444:v.dx<0?36:x,ey=v.dy>0?661:v.dy<0?310:y,side=v.dx?ex:(x<240?36:444),sx=standX(v.slot);let p=[[x,y],[ex,ey]];if(v.dy<0){p.push([sx,310]);}else{p.push([side,ey],[side,310],[sx,310]);}p.push([sx,248]);return p}
function pathsConflict(a,b,pad){for(let i=1;i<a.length;i++)for(let j=1;j<b.length;j++){let u=a[i-1],v=a[i],x=b[j-1],y=b[j];if(Math.min(u[0],v[0])<=Math.max(x[0],y[0])+pad&&Math.max(u[0],v[0])+pad>=Math.min(x[0],y[0])&&Math.min(u[1],v[1])<=Math.max(x[1],y[1])+pad&&Math.max(u[1],v[1])+pad>=Math.min(x[1],y[1]))return true}return false}function setPath(v,p){p=p.filter((q,i)=>!i||Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>.1);let out=[p[0]];for(let i=1;i<p.length-1;i++){let a=p[i-1],b=p[i],c=p[i+1],r=Math.min(17,Math.hypot(b[0]-a[0],b[1]-a[1])/2,Math.hypot(c[0]-b[0],c[1]-b[1])/2),d=Math.hypot(b[0]-a[0],b[1]-a[1]),e=Math.hypot(c[0]-b[0],c[1]-b[1]),u=[b[0]+(a[0]-b[0])*r/d,b[1]+(a[1]-b[1])*r/d],w=[b[0]+(c[0]-b[0])*r/e,b[1]+(c[1]-b[1])*r/e];out.push(u);for(let j=1;j<=8;j++){let t=j/8;out.push([(1-t)**2*u[0]+2*t*(1-t)*b[0]+t*t*w[0],(1-t)**2*u[1]+2*t*(1-t)*b[1]+t*t*w[1]])}}out.push(p.at(-1));v.path=out;v.seg=0;v.p=0;v.tx=out[0][0];v.ty=out[0][1];v.ta=v.a}
function move(v){if(hostPaused||!active||paused||v.state!=='lot')return;if(hitPending||v.hit>0)return;if(blocked(v)){playSound('hit');let o=blocker(v);v.hit=.65;v.impact=Math.max(0,Math.abs((o.x-v.x)*v.dx+(o.y-v.y)*v.dy)-v.len/2-(o.dx===v.dx||o.dx===-v.dx?o.len:o.wid)/2-1);v.target=o;wrong++;hearts--;if(!hearts)hitPending=true;save();return}let i=slots.indexOf(null);if(i<0)return;playSound('launch');slots[i]=v;v.slot=i;v.state='waiting';v.tx=v.x;v.ty=v.y;v.ta=v.a;save();}
function advance(v,dt){let speed=v.state==='depart'?330:310;while(dt>0&&v.seg<v.path.length-1){let a=v.path[v.seg],b=v.path[v.seg+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.001){v.seg++;continue}let step=Math.min(dt*speed,len-v.p);v.p+=step;dt-=step/speed;v.tx=a[0]+(b[0]-a[0])*v.p/len;v.ty=a[1]+(b[1]-a[1])*v.p/len;v.ta=Math.atan2(b[1]-a[1],b[0]-a[0]);if(v.p>=len-.01){v.seg++;v.p=0}}if(v.seg>=v.path.length-1){if(v.state==='travel'){v.state='stand';v.ta=-Math.PI/2}else{v.state='gone';slots[v.slot]=null;score+=50}}}
function modal(html){paused=true;$('modal').innerHTML='<div class="panel">'+html+'</div>';$('modal').classList.remove('hide')}function closeModal(){paused=false;$('modal').classList.add('hide')}function pause(){modal('<h2>Paused</h2><button onclick="closeModal()">Resume</button><button onclick="start(level)">Restart</button><button onclick="home()">Home</button>')}function settings(){modal('<h2>How to play</h2><p>Tap cars in their arrow direction. Match the front passengers to their vehicle color. Fill each vehicle to free a stand.</p><button onclick="toggleSound()">Sound '+(sound?'ON':'OFF')+'</button><button onclick="closeModal()">OK</button>')}function fail(){playSound('loss');modal('<h2>No space left!</h2><p>All stands are occupied and no passenger can board.</p>'+(!extra?'<button class="gold" onclick="ad()">Preview reward · +1 stand</button>':'<p>Emergency stand already used.</p>')+'<button onclick="start(level)">Try again</button><button onclick="home()">Home</button>')}function toggleSound(){sound=!sound;if(!sound)stopSound();save();settings()}
function ad(){if(hostPaused||rewardPending||extra||!sdk)return;const t=epoch;rewardPending=true;sdk.requestTestReward('revive',approved=>{rewardPending=false;if(t!==epoch)return;if(approved){extra=true;slots.push(null);closeModal();draw();save()}})}

// Original v2.3 browser SFX cues adapted to local lifecycle.
let audioContext=null,voices=new Set();
const cuePatterns={hit:[[185,.11,0,76]],impact:[[185,.11,0,76]],exit:[[410,.1,0,730]],launch:[[165,.13,0,303]],engine:[[165,.13,0,303]],reverse:[[250,.09,0,160]],hint:[[510,.1],[685,.12,.07]],board:[[385,.07],[563,.09,.048]],loss:[[300,.14],[230,.18,.10],[164,.22,.20]],fail:[[300,.14],[230,.18,.10],[164,.22,.20]],win:[[523,.13],[659,.13,.085],[784,.15,.17],[1046,.22,.265]]};
function playSound(key){
 if(!sound||hostPaused||!Object.prototype.hasOwnProperty.call(cuePatterns,key))return;
 try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;audioContext??=new Ctx();if(audioContext.state==='suspended')void audioContext.resume().catch(()=>{});
 for(const [f,d,delay=0,end] of cuePatterns[key]){if(voices.size>=20)break;const osc=audioContext.createOscillator(),amp=audioContext.createGain(),t=audioContext.currentTime+delay;osc.type=key==='hit'||key==='impact'?'sine':'triangle';osc.frequency.setValueAtTime(f,t);if(end)osc.frequency.exponentialRampToValueAtTime(end,t+d);amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.045,t+.012);amp.gain.exponentialRampToValueAtTime(.0001,t+d);osc.connect(amp);amp.connect(audioContext.destination);voices.add(osc);osc.onended=()=>{voices.delete(osc);osc.disconnect();amp.disconnect()};osc.start(t);osc.stop(t+d+.02)}
 }catch{/* audio is optional; never block play */}}
function stopSound(){for(const osc of voices){try{osc.stop()}catch{}}voices.clear()}
window.addEventListener('pagehide',()=>{stopSound();if(audioContext&&audioContext.state!=='closed')void audioContext.close().catch(()=>{})},{once:true});
function heartFail(){playSound('loss');modal('<div style="font-size:48px">💔</div><h2>GAME OVER</h2><p>Three collision attempts used.</p>'+(!heartUsed?'<button class="gold" onclick="heartAd()">Preview reward · +1 heart</button>':'<p>Extra heart already used.</p>')+'<button onclick="start(level)">Try again</button><button onclick="home()">Home</button>')}function heartAd(){if(hostPaused||rewardPending||heartUsed||hearts!==0||!sdk)return;const t=epoch;rewardPending=true;sdk.requestTestReward('revive',approved=>{rewardPending=false;if(t!==epoch)return;if(approved){heartUsed=true;hearts=1;hitPending=false;closeModal();draw();save()}})}
function win(){playSound('win');active=false;let s=extra||heartUsed?1:wrong>0?2:3;records[level]=Math.max(records[level]||0,s);unlocked=Math.min(100,Math.max(unlocked,level+1));save();modal('<div class="stars">'+Array.from({length:3},(_,i)=>'<span>'+(i<s?'★':'☆')+'</span>').join('')+'</div><h2>AMAZING!</h2><p>Level '+level+' completed</p><h2>'+score+' points</h2><button class="green pulse" onclick="level===100?home():start(level+1)">'+(level===100?'LEVELS':'NEXT LEVEL ▶')+'</button><br><button onclick="home()">Home</button><button onclick="start(level)">Again</button>');for(let i=0;i<45;i++){let e=document.createElement('i');e.className='conf';e.style.cssText=`left:${Math.random()*100}%;background:${colors[i%8]};animation-delay:${Math.random()*1.8}s`;$('modal').append(e)}}
let shift=0,clock=0,hearts=3,heartUsed=false,hitPending=false;
function update(dt){if(hostPaused||!active||paused)return;clock+=dt;shift=Math.max(0,shift-dt*5);for(let v of vehicles){v.hit=Math.max(0,v.hit-dt);if(v.state==='waiting'){let step=Math.min(dt*70,Math.max(0,v.len*.12-Math.hypot(v.tx-v.x,v.ty-v.y)));v.tx+=v.dx*step;v.ty+=v.dy*step;}if(v.state==='travel'||v.state==='depart')advance(v,dt);if(v.state==='loading')v.wait-=dt}if(hitPending){if(!vehicles.some(v=>v.hit>0)){hitPending=false;heartFail()}return}for(let v of vehicles){if(v.state!=='waiting'&&!(v.state==='loading'&&v.wait<=0))continue;let departing=v.state==='loading';if(!departing&&vehicles.some(o=>o!==v&&(o.state==='lot'||o.state==='waiting')&&(v.dx?Math.abs(o.y-v.y)<1&&(o.x-v.x)*v.dx>0:Math.abs(o.x-v.x)<1&&(o.y-v.y)*v.dy>0)))continue;let path=departing?[[standX(v.slot),248],[standX(v.slot),194],[505,194]]:route(v);if(vehicles.some(o=>(o.state==='travel'||o.state==='depart')&&pathsConflict(path,o.path.slice(o.seg),Math.max(v.len,v.wid)/2+Math.max(o.len,o.wid)/2+5)))continue;v.state=departing?'depart':'travel';setPath(v,path)}boarding-=dt;if(boarding<=0&&queue.length){let v=slots.find(v=>v&&v.state==='stand'&&v.color===queue[0]&&v.filled+(v.inflight||0)<v.cap);if(v){let c=queue.shift();shift=1;v.inflight=(v.inflight||0)+1;particles.push({v,c,t:0});boarding=.20}}for(let p of particles){p.t+=dt;if(p.t>=.65){let v=p.v;v.inflight--;v.filled++;done++;score+=10;if(v.filled===v.cap){playSound('board');v.state='loading';v.wait=.35}}}particles=particles.filter(p=>p.t<.65);save();if(vehicles.every(v=>v.state==='gone')){finish+=dt;if(finish>.85)win()}else if(!particles.length&&slots.every(v=>v&&v.state==='stand')&&!slots.some(v=>v.color===queue[0]))fail()}
function qpos(i){let row=Math.floor(i/5),col=Math.floor(i)%5;let t=i/5*15;let x,y;if(t<65){x=240;y=163-t}else if(t<180){x=240-(t-65);y=98}else if(t<240){x=125;y=98-(t-180)}else{x=125-(t-240)%85;y=38-Math.floor((t-240)/85)*15}return [x+(col-2)*13,y]}
function draw(){g.clearRect(0,0,480,690);rr(0,0,480,690,0,'#f6f9fc');
// raised terminal and pedestrian corridor
rr(12,8,456,169,22,'#d4e0e9');rr(12,4,456,166,22,'#fff');g.lineCap='round';g.lineJoin='round';g.strokeStyle='#c4d2df';g.lineWidth=76;g.beginPath();g.moveTo(125,0);g.lineTo(125,98);g.lineTo(240,98);g.lineTo(240,164);g.stroke();g.strokeStyle='#e5edf3';g.lineWidth=68;g.stroke();text('TERMINAL',365,35,14);text(queue.length+' waiting',365,55,12);for(let i=Math.min(queue.length,100)-1;i>=0;i--){let [x,y]=qpos(i+shift);if(y>0)person(x,y+Math.sin(clock*15+i)*shift*2,queue[i])}
rr(0,178,480,144,0,'#637287');rr(0,178,480,5,0,'#c9d5e1');rr(0,318,480,5,0,'#c9d5e1');g.strokeStyle='#e5edf2';g.lineWidth=2;g.setLineDash([13,12]);g.beginPath();g.moveTo(0,194);g.lineTo(480,194);g.moveTo(0,310);g.lineTo(480,310);g.stroke();g.setLineDash([]);text('→',452,190,15,'white');
for(let i=0;i<5;i++){let x=standX(i);rr(x-32,213,64,70,8,'#526176');g.strokeStyle=i===4&&!extra?'#ffd36a':'#dbe7ef';g.lineWidth=2;g.setLineDash(i===4&&!extra?[5,4]:[]);g.strokeRect(x-30,215,60,66);g.setLineDash([]);if(i===4&&!extra)text('+1',x,253,20,'#ffd36a');else if(!slots[i])text('P'+(i+1),x,253,14,'#aebfd0')}
rr(8,325,464,357,20,'#c9d5df');rr(13,329,454,348,17,'#75869a');rr(63,332,354,310,12,'#e9eff4');g.strokeStyle='#fff';g.lineWidth=2;g.setLineDash([10,12]);g.beginPath();g.moveTo(36,337);g.lineTo(36,660);g.lineTo(444,660);g.lineTo(444,337);g.stroke();g.setLineDash([]);for(let y of [385,490,595]){text('↑',36,y,20,'#dbe6ef');text('↑',444,y,20,'#dbe6ef')}text('EXIT',240,674,11,'#fff');
for(let v of vehicles){if(v.state==='lot'||v.state==='waiting'){let t=1-v.hit/.65,h=v.hit?(t<.32?v.impact*(t/.32)**2:v.impact*Math.max(0,1-(t-.32)/.42)+Math.sin((t-.32)*38)*Math.max(0,1-t)*2):0;let shake=vehicles.some(o=>o.target===v&&o.hit>.29&&o.hit<.45)?Math.sin(clock*95)*2:0;car(v,(v.state==='waiting'?v.tx:v.x)+v.dx*h+shake,(v.state==='waiting'?v.ty:v.y)+v.dy*h,v.a);if(v.state==='waiting')text('✓',v.x,v.y-12,12,'#168b49');if(v.hit>.25&&v.hit<.46){let px=v.x+v.dx*(h+v.len*.5),py=v.y+v.dy*(h+v.len*.5);for(let k=0;k<8;k++){let a=k*Math.PI/4,r=5+(.46-v.hit)*80;g.strokeStyle=k%2?'#ffcc42':'#f36b32';g.lineWidth=2;g.beginPath();g.moveTo(px+Math.cos(a)*r,py+Math.sin(a)*r);g.lineTo(px+Math.cos(a)*(r+5),py+Math.sin(a)*(r+5));g.stroke()}}}else if(v.state==='travel'||v.state==='depart')car(v,v.tx,v.ty,v.ta);else if(v.state==='stand'||v.state==='loading'){car(v,standX(v.slot),248,-Math.PI/2);text(v.filled+'/'+v.cap,standX(v.slot),277,12,'white')}}for(let p of particles){let t=Math.min(1,p.t/.65),x=240+(standX(p.v.slot)-240)*Math.max(0,(t-.25)/.75),y=163+85*t;person(x,y-Math.abs(Math.sin(t*20))*3,p.c)}$('hearts').textContent='♥'.repeat(hearts)+'♡'.repeat(3-hearts);$('score').textContent='Score '+score;$('progress').textContent=done+'/'+total+' riders';$('stands').textContent=slots.filter(Boolean).length+'/'+slots.length+' stands'}
cv.addEventListener('pointerdown',e=>{let r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*480/r.width,y=(e.clientY-r.top)*690/r.height;let v=vehicles.find(v=>v.state==='lot'&&Math.abs((x-v.x)*v.dx+(y-v.y)*v.dy)<v.len/2+3&&Math.abs((x-v.x)*v.dy-(y-v.y)*v.dx)<v.wid/2+4);if(v)move(v)});// Simulation stays on its original animation clock. Avoid repeatedly rasterizing
// the static parking board on low-resource WebViews; cap animated draws at 30fps.
let lastPaint=0,wasMoving=false;
function visuallyMoving(){return shift>0||particles.length>0||hitPending||vehicles.some(v=>
 v.hit>0||['waiting','travel','loading','depart'].includes(v.state))}
function loop(t){
 let dt=Math.min(.05,(t-last)/1000||0);last=t;
 if(!$('game').classList.contains('hide')&&!hostPaused&&active&&!paused){
  const before=visuallyMoving();update(dt);
  const moving=visuallyMoving();
  // Always draw the terminal frame as movement ends, even if the cap would skip it.
  if((before||moving||wasMoving)&&(t-lastPaint>=1000/30||(!moving&&wasMoving))){
   draw();lastPaint=t
  }
  wasMoving=moving;
 }
 requestAnimationFrame(loop)
}

// Save action boundaries, never live objects. In-flight riders count as
// boarded; full vehicles are marked departed. Reload settles accepted moves
// at their reserved stands, so animation replay cannot double-award score.
function checkpoint(){
 const inGame=!$('game').classList.contains('hide');
 const gone=inGame?vehicles.filter(v=>v.state==='gone'||v.filled+(v.inflight||0)===v.cap).map(v=>v.id):[];
 const goneSet=new Set(gone);
 const stands=inGame?slots.map(v=>v&&!goneSet.has(v.id)?[v.id,v.filled+(v.inflight||0)]:null):[];
 return {version:1,screen:inGame?'game':'home',level:inGame?level:unlocked,stars:Array.from({length:100},(_,i)=>records[i+1]||0).join(''),gone:gone.sort((a,b)=>a-b),stands,hearts:inGame?hearts:3,heartUsed:inGame?heartUsed:false,extra:inGame?extra:false,wrong:inGame?wrong:0,sound};
}
let lastSave='';
function save(){if(!sdk)return;const state=checkpoint(),encoded=JSON.stringify(state);if(encoded!==lastSave){lastSave=encoded;sdk.save(state)}}
function hydrate(s){
 if(!s||s.screen!=='game'){home();return}
 start(s.level);extra=s.extra;heartUsed=s.heartUsed;hearts=s.hearts;wrong=s.wrong;
 const gone=new Set(s.gone),taken=new Set();let boarded=0;
 for(const v of vehicles){if(gone.has(v.id)){v.state='gone';v.filled=v.cap;boarded+=v.cap;taken.add(v.id)}}
 slots=Array(extra?5:4).fill(null);
 s.stands.slice(0,slots.length).forEach((value,i)=>{
   if(!value)return;const [id,filled]=value;const v=vehicles.find(o=>o.id===id);
   if(!v||taken.has(id)||filled<0||filled>=v.cap)return;
   taken.add(id);v.slot=i;v.filled=filled;v.state='stand';v.tx=standX(i);v.ty=248;v.ta=-Math.PI/2;slots[i]=v;boarded+=filled;
 });
 queue=queue.slice(boarded);done=boarded;score=boarded*10+gone.size*50;
 if(vehicles.every(v=>v.state==='gone'))win();
 else if(!hearts)heartFail();
 else if(slots.every(v=>v&&v.state==='stand')&&!slots.some(v=>v.color===queue[0]))fail();
 draw();
}
// Keep the native splash until the functional document is initialized and painted.
function setHostPaused(value){
 hostPaused=value;document.body.style.pointerEvents=value?'none':'';
 if(value)stopSound();
}
// Preserve DOM accessibility on Android WebView; native pauses hide the
// WebView descendants while its overlay is visible. Explicitly block input
// at capture phase until the acknowledged host resume.
for(const kind of ['click','keydown','pointerdown','pointerup','touchstart','touchend']){
 document.addEventListener(kind,e=>{if(hostPaused){e.preventDefault();e.stopImmediatePropagation()}},{capture:true,passive:false})
}
setHostPaused(true);
hydrate(config.saved);
function connectAfterPaint(){
 if(sdk)return;
 if(!(!$('game').classList.contains('hide')?$('title').innerHTML.includes('LEVEL '):$('play').textContent.startsWith('PLAY LEVEL ')&&$('levels').children.length===100))throw Error('Game UI did not initialize');
 sdk=window.IQPlayBox(config,{pause:setHostPaused});
 save();
}
function waitForInitialPaint(){requestAnimationFrame(()=>requestAnimationFrame(connectAfterPaint))}
if(document.readyState==='complete')waitForInitialPaint();
else window.addEventListener('load',waitForInitialPaint,{once:true});
requestAnimationFrame(loop);


// Fit the rendered canvas to the true remaining viewport; pointer coordinates
// continue using the same intrinsic aspect ratio. No page or pinch zoom.
function fitCanvas(){
 const wrap=$('board-wrap'),c=$('cv'),r=wrap.getBoundingClientRect();
 if(!r.width||!r.height)return;
 const width=Math.min(r.width,r.height*0.6956521739130435);
 c.style.width=width+'px';c.style.height=(width/0.6956521739130435)+'px';
}
if(typeof ResizeObserver==='function')new ResizeObserver(fitCanvas).observe($('board-wrap'));
window.addEventListener('resize',fitCanvas);
