'use strict';
// Port of the user's original BubbleBoard in IQPlayBox Flutter lib/models.dart.
// Original seeded boards & Random(level * 117 + shots * 501) nextInt values
// were recovered from the supplied compiled Flutter web build into levels.json.
class BubbleBoard {
  static rows=11; static cols=9; static radius=.049; static height=1.18;
  static gap=.105; static rise=.091; static origin={x:.5,y:1.09};
  constructor(level){
    this.level=level;
    this.data=levels[level-1];
    this.cells=new Map(this.data.cells);
    this.shots=this.data.shots;
    this.removed=0;this.combo=0;this.lostLine=false;
    this.flight=null;this.velocity={x:0,y:-1};this.flyingColor=0;this.effects=[];
    this.next=this.chooseColor();
  }
  width(r){return r%2?8:9}
  point(i){return {x:.08+(i%9+(Math.floor(i/9)%2?.5:0))*.105,y:.061+Math.floor(i/9)*.091}}
  chooseColor(){
    const available=[...new Set(this.cells.values())].sort((a,b)=>a-b);
    return available.length?available[this.data.nextIndices[this.shots][available.length-1]]:0;
  }
  *neighbors(id){
    const r=Math.floor(id/9),c=id%9;
    for(const [dr,dc] of [[0,-1],[0,1],[-1,0],[1,0],[-1,r%2?1:-1],[1,r%2?1:-1]]){
      const rr=r+dr,cc=c+dc;
      if(rr>=0&&rr<11&&cc>=0&&cc<this.width(rr))yield rr*9+cc;
    }
  }
  direction(target){
    const dx=target.x-.5,dy=Math.min(-.18,target.y-1.09),len=Math.hypot(dx,dy);
    return {x:dx/len,y:dy/len};
  }
  advance(p,v,distance){
    let x=p.x+v.x*distance,dx=v.x;
    if(x<.049){x=2*.049-x;dx=-dx}
    if(x>1-.049){x=2*(1-.049)-x;dx=-dx}
    return [{x,y:p.y+v.y*distance},{x:dx,y:v.y}];
  }
  collision(p){
    let hit=null,best=.049*1.96;
    for(const id of this.cells.keys()){
      const q=this.point(id),dist=Math.hypot(q.x-p.x,q.y-p.y);
      if(dist<best){best=dist;hit=id}
    }
    return hit;
  }
  shoot(target){
    if(this.flight||this.shots<=0||this.lostLine||!this.cells.size)return false;
    this.velocity=this.direction(target);this.flight={...BubbleBoard.origin};
    this.flyingColor=this.next;this.shots--;return true;
  }
  tick(){
    if(!this.flight)return;
    for(let step=0;step<3;step++){
      const [p,v]=this.advance(this.flight,this.velocity,.012);
      this.flight=p;this.velocity=v;
      const hit=this.collision(p);
      if(hit!==null||p.y<=this.point(0).y){this.land(p,hit);return}
    }
  }
  guide(target){
    let p={...BubbleBoard.origin},v=this.direction(target);const out=[];
    for(let i=0;i<140;i++){
      [p,v]=this.advance(p,v,.014);
      if(this.collision(p)!==null||p.y<=this.point(0).y)break;
      if(i%5===3)out.push(p);
    }
    return out;
  }
  connected(seeds,accept){
    const visited=new Set(seeds),queue=[...visited];
    for(let i=0;i<queue.length;i++)for(const n of this.neighbors(queue[i]))
      if(accept(n)&&!visited.has(n)){visited.add(n);queue.push(n)}
    return visited;
  }
  land(p,hit){
    this.flight=null;this.effects=[];
    const choices=(hit===null?Array.from({length:9},(_,i)=>i):[...this.neighbors(hit)]).filter(i=>!this.cells.has(i));
    if(!choices.length){this.lostLine=true;return}
    const distance=i=>{const q=this.point(i);return Math.hypot(q.x-p.x,q.y-p.y)};
    choices.sort((a,b)=>distance(a)-distance(b));
    const id=choices[0];this.cells.set(id,this.flyingColor);
    const group=this.connected([id],n=>this.cells.get(n)===this.flyingColor);
    this.combo=0;
    if(group.size>=3){
      const before=this.cells.size;
      for(const item of group){this.effects.push({id:item,color:this.cells.get(item),fall:false});this.cells.delete(item)}
      const attached=this.connected([...this.cells.keys()].filter(n=>n<9),n=>this.cells.has(n));
      for(const [n,c] of this.cells)if(!attached.has(n)){
        this.effects.push({id:n,color:c,fall:true});this.cells.delete(n)
      }
      this.combo=before-this.cells.size;this.removed+=this.combo;
    }
    this.lostLine=[...this.cells.keys()].some(n=>Math.floor(n/9)>=10);
    this.next=this.chooseColor();
  }
  result(){return this.flight?null:!this.cells.size?'win':this.shots===0||this.lostLine?'loss':null}
  get score(){return this.removed*15}
  encodeCells(){return [...this.cells].map(([id,c])=>id.toString(36).padStart(2,'0')+c).join('')}
  restoreCells(encoded){this.cells=new Map();for(let i=0;i<encoded.length;i+=3)this.cells.set(parseInt(encoded.slice(i,i+2),36),Number(encoded[i+2]))}
}

// HOST_UI_START
const $=id=>document.getElementById(id),canvas=$('board'),g=canvas.getContext('2d');
const W=800,H=W*1.18,INK='#12122c',MINT='#a2fbe2';
const jewelColors=['#ff6b91','#7bdcf9','#ffcf64','#67e1ad','#b19aff','#ff9866'];
const shapeNames=['heart','drop','star','leaf','gem','bolt'];
let sdk=null,hostPaused=true,localPaused=false,board=null,aim=null,pointer=null,pendingVector=null,result=null,screen='home';
let best=(config.saved?.best??Array(8).fill(0)).slice(),completed=config.saved?.completed??0,haptic=config.saved?.haptic??true;
let lastTime=0,elapsed=0,particles=[],lastCheckpoint='';
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false;
function currentLevel(){for(let i=0;i<8;i++)if(!(completed&(1<<i)))return i+1;return 8}
function checkpoint(){
  const active=screen==='game'&&board;
  return {version:1,screen:active?'game':'home',level:active?board.level:currentLevel(),
    best:best.slice(),completed,cells:active?board.encodeCells():'',shots:active?board.shots:0,
    next:active?board.next:0,removed:active?board.removed:0,combo:active?board.combo:0,
    lostLine:active?board.lostLine:false,flight:active&&pendingVector?[pendingVector.x,pendingVector.y]:null,haptic};
}
function save(){
  if(!sdk)return;const state=checkpoint(),encoded=JSON.stringify(state);
  if(encoded!==lastCheckpoint){lastCheckpoint=encoded;sdk.save(state)}
}
function closeModal(){$('modal').hidden=true;localPaused=false}
function showHome(){
  screen='home';board=null;aim=null;pointer=null;pendingVector=null;result=null;particles=[];closeModal();
  $('game').hidden=true;$('home').hidden=false;$('levelList').textContent='';
  const current=currentLevel();
  for(let i=1;i<=8;i++){
    const b=document.createElement('button');b.className='level-button'+(i===current?' current':'');
    b.setAttribute('aria-label','Level '+i+(completed&(1<<(i-1))?', completed':''));
    const big=document.createElement('strong'),small=document.createElement('small');
    big.textContent=i;small.textContent=completed&(1<<(i-1))?'★  '+best[i-1]:i===current?'▸  Play':best[i-1]?'Best '+best[i-1]:'Ready';
    b.append(big,small);b.onclick=()=>start(i);$('levelList').append(b)
  }
  $('summary').textContent=completed.toString(2).split('1').length-1+' of 8 levels cleared';
  $('play').textContent=completed===255?'Replay level '+current:'Play level '+current;
  $('play').onclick=()=>start(current);
  $('vibration').textContent='Vibration: '+(haptic?'on':'off');
  save();
}
function start(n){
  if(!Number.isSafeInteger(n)||n<1||n>8)return;
  screen='game';board=new BubbleBoard(n);aim=null;pointer=null;pendingVector=null;result=null;particles=[];
  closeModal();$('home').hidden=true;$('game').hidden=false;$('cue').textContent='Drag to aim. Release to shoot.';
  renderHud();fitCanvas();draw();save()
}
function renderHud(){
  if(!board)return;
  $('levelLabel').textContent='LEVEL '+board.level+' / 8';
  $('left').textContent=board.cells.size;$('shots').textContent=board.shots;$('score').textContent=board.score;
  $('left').setAttribute('aria-label','Bubbles left: '+board.cells.size);
  $('shots').setAttribute('aria-label','Shots left: '+board.shots);
  $('score').setAttribute('aria-label','Score: '+board.score);
  $('nextShape').textContent=shapeNames[board.next]??'heart';
}
function mix(a,b,t){
  const color=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
  const ca=color(a),cb=color(b);
  return '#'+ca.map((v,i)=>Math.round(v+(cb[i]-v)*t).toString(16).padStart(2,'0')).join('');
}
function symbolPath(type,x,y,r){
  g.save();g.translate(x,y);g.scale(r,r);
  g.fillStyle=INK;g.beginPath();
  if(type===0){
    g.moveTo(0,.36);g.bezierCurveTo(-.8,-.15,-.48,-.70,0,-.31);
    g.bezierCurveTo(.48,-.70,.8,-.15,0,.36);g.closePath()
  }else if(type===1){
    g.moveTo(0,-.57);g.bezierCurveTo(.12,-.31,.46,.02,.40,.25);
    g.bezierCurveTo(.28,.65,-.29,.65,-.4,.24);g.bezierCurveTo(-.47,-.01,-.11,-.32,0,-.57);g.closePath()
  }else if(type===2){
    for(let i=0;i<10;i++){let a=-Math.PI/2+i*Math.PI/5,s=i%2?.24:.57;const px=Math.cos(a)*s,py=Math.sin(a)*s;i?g.lineTo(px,py):g.moveTo(px,py)}
    g.closePath()
  }else if(type===3){
    g.moveTo(-.47,.42);g.bezierCurveTo(-.68,-.18,-.07,-.57,.53,-.50);
    g.bezierCurveTo(.43,.03,.30,.54,-.47,.42);g.closePath()
  }else if(type===4){
    g.moveTo(-.53,-.12);g.lineTo(-.25,-.46);g.lineTo(.25,-.46);g.lineTo(.53,-.12);g.lineTo(0,.56);g.closePath()
  }else{g.moveTo(.11,-.58);g.lineTo(-.49,.10);g.lineTo(-.07,.10);g.lineTo(-.11,.58);g.lineTo(.48,-.13);g.lineTo(.07,-.13);g.closePath()}
  g.fill();g.restore();
}
function orb(p,type,scale=1,alpha=1){
  const x=p.x*W,y=p.y*W,r=.049*W*scale,c=jewelColors[type]??jewelColors[0];
  g.save();g.globalAlpha=alpha;
  g.fillStyle='rgba(0,0,0,.45)';g.beginPath();g.arc(x,y+r*.12,r,0,Math.PI*2);g.fill();
  const paint=g.createRadialGradient(x-r*.41,y-r*.5,0,x,y,r*1.1);
  paint.addColorStop(0,mix(c,'#ffffff',.67));paint.addColorStop(.46,c);paint.addColorStop(1,mix(c,INK,.42));
  g.fillStyle=paint;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  g.strokeStyle='rgba(255,255,255,.24)';g.lineWidth=1.5;g.beginPath();g.arc(x,y,r*.93,0,Math.PI*2);g.stroke();
  symbolPath(type,x,y,r);g.restore();
}
function draw(){
  if(!board)return;g.clearRect(0,0,W,H);
  g.strokeStyle='rgba(255,145,168,.38)';g.lineWidth=2.8;
  for(let i=0;i<18;i++){g.beginPath();g.moveTo(W*i/18,W*.997);g.lineTo(W*(i+.46)/18,W*.997);g.stroke()}
  for(const [id,type] of board.cells)orb(board.point(id),type);
  if(aim&&!board.flight&&!result){
    g.fillStyle='rgba(255,255,255,.54)';
    for(const p of board.guide(aim)){g.beginPath();g.arc(p.x*W,p.y*W,.007*W,0,Math.PI*2);g.fill()}
  }
  const launch=BubbleBoard.origin;
  g.fillStyle='#333760';g.strokeStyle='rgba(162,251,226,.4)';g.lineWidth=2;
  g.beginPath();g.arc(launch.x*W,launch.y*W,.069*W,0,Math.PI*2);g.fill();g.stroke();
  if(board.flight)orb(board.flight,board.flyingColor);else if(!result)orb(launch,board.next);
  for(const p of particles){
    const f=Math.min(1,p.time/(p.fall?420:240));
    orb({x:p.x,y:p.y+(p.fall?f*f*.35:0)},p.color,p.fall?1:Math.max(.1,1-f*.85),1-f)
  }
}
function buzz(ok){if(haptic)try{navigator.vibrate?.(ok?24:8)}catch{}}
function allowed(){return sdk&&!hostPaused&&!localPaused&&screen==='game'&&board&&!result&&!board.flight}
function fire(target){
  if(!allowed())return;
  if(board.shoot(target)){
    pendingVector={...board.velocity};aim=null;$('cue').textContent='';renderHud();draw();save()
  }
}
function point(e){const r=canvas.getBoundingClientRect();return {x:Math.max(-1,Math.min(2,(e.clientX-r.left)/r.width)),y:Math.max(-1,Math.min(2,(e.clientY-r.top)/r.width))}}
canvas.addEventListener('pointerdown',e=>{
  if(!allowed()||pointer!==null)return;pointer=e.pointerId;canvas.setPointerCapture?.(e.pointerId);aim=point(e);draw()
});
canvas.addEventListener('pointermove',e=>{if(pointer!==e.pointerId||!allowed())return;aim=point(e);draw()});
canvas.addEventListener('pointerup',e=>{if(pointer!==e.pointerId)return;pointer=null;if(allowed())fire(point(e));aim=null;draw()});
canvas.addEventListener('pointercancel',e=>{if(pointer===e.pointerId){pointer=null;aim=null;draw()}});
canvas.addEventListener('keydown',e=>{
  if(!allowed())return;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();const p=aim??{x:.5,y:.2};
    aim={x:Math.max(-1,Math.min(2,p.x+(e.key==='ArrowLeft'?-.04:e.key==='ArrowRight'?.04:0))),y:Math.max(0,Math.min(.91,p.y+(e.key==='ArrowUp'?-.04:e.key==='ArrowDown'?.04:0)))};
    draw();
  }else if(e.key==='Enter'||e.key===' '){e.preventDefault();fire(aim??{x:.5,y:.2})}
});
function modal(title,body,actions,icon){
  localPaused=true;aim=null;pointer=null;$('modalIcon').textContent=icon;$('modalTitle').textContent=title;
  $('modalCopy').textContent=body;$('modalActions').textContent='';
  actions.forEach(([label,fn],i)=>{const b=document.createElement('button');b.textContent=label;b.className=i===0?'primary':'secondary';b.onclick=fn;$('modalActions').append(b)});
  $('modal').hidden=false;draw();$('modalActions').firstElementChild?.focus()
}
function showResult(){
  const won=result==='win',score=board.score,n=board.level;
  modal(won?'Level cleared!':'Try again','Score '+score+'  •  Best '+best[n-1],
    [[won&&n<8?'Next level':'Play again',()=>start(won&&n<8?n+1:n)],['Level list',showHome]],won?'★':'↻');
}
function evaluate(){
  result=board.result();if(!result)return;
  best[board.level-1]=Math.max(best[board.level-1],board.score);
  if(result==='win')completed|=1<<(board.level-1);
  save();showResult()
}
function finishFlight(){
  pendingVector=null;
  if(!reduced)for(const e of board.effects){const p=board.point(e.id);particles.push({...p,color:e.color,fall:e.fall,time:0})}
  buzz(board.combo>0);$('cue').textContent=board.combo?board.combo+' popped!':'Drag to aim. Release to shoot.';
  renderHud();evaluate();draw();save()
}
function animate(now){
  const dt=lastTime?Math.min(64,now-lastTime):0;lastTime=now;
  if(screen==='game'&&board&&!hostPaused){
    if(!localPaused&&board.flight){
      elapsed+=dt;
      while(elapsed>=16&&board.flight){elapsed-=16;board.tick();if(!board.flight){elapsed=0;finishFlight()}}
    }else elapsed=0;
    const hadParticles=particles.length>0;if(!localPaused||result){for(const p of particles)p.time+=dt;particles=particles.filter(p=>p.time<(p.fall?420:240))}
    if(board.flight||hadParticles||particles.length)draw()
  }else elapsed=0;
  requestAnimationFrame(animate);
}
function fitCanvas(){
  const r=$('fieldWrap').getBoundingClientRect();if(!r.width||!r.height)return;
  const width=Math.min(r.width,r.height/1.18,475);
  canvas.style.width=width+'px';canvas.style.height=width*1.18+'px';draw()
}
if(typeof ResizeObserver==='function')new ResizeObserver(fitCanvas).observe($('fieldWrap'));
window.addEventListener('resize',fitCanvas);
$('levelsBack').onclick=showHome;
$('pause').onclick=()=>{if(!board||result)return;modal('Paused','Take your time.',[['Resume',closeModal],['Restart level',()=>start(board.level)],['Level list',showHome]],'Ⅱ')};
$('help').onclick=()=>modal('How to play','Touch and drag to aim, then release to fire. Bank shots off the walls. Connect 3 or more matching bubbles to pop them. Detached clusters fall. Match by shape as well as color.',[['Got it',closeModal]],'?');
$('vibration').onclick=()=>{haptic=!haptic;$('vibration').textContent='Vibration: '+(haptic?'on':'off');save()};
function restore(s){
  if(!s||s.screen!=='game'){showHome();return}
  start(s.level);
  board.restoreCells(s.cells);board.shots=s.shots;board.next=s.next;board.removed=s.removed;board.combo=s.combo;board.lostLine=s.lostLine;
  if(s.flight){pendingVector={x:s.flight[0],y:s.flight[1]};board.flight={...BubbleBoard.origin};board.velocity={...pendingVector};board.flyingColor=board.next}
  renderHud();evaluate();draw();
}
function setHostPaused(value){
  hostPaused=value;document.body.style.pointerEvents=value?'none':'';
  pointer=null;aim=null;elapsed=0;draw()
}
for(const kind of ['click','keydown','pointerdown','pointerup','touchstart','touchend']){
  document.addEventListener(kind,e=>{if(hostPaused){e.preventDefault();e.stopImmediatePropagation()}},{capture:true,passive:false})
}
setHostPaused(true);
restore(config.saved);
function connectAfterPaint(){
  if(sdk)return;
  if(screen==='home'?$('levelList').children.length!==8:!board||!$('levelLabel').textContent.includes(' / 8'))throw Error('Bubble UI did not initialize');
  sdk=window.IQPlayBox(config,{pause:setHostPaused});
  save()
}
function afterPaint(){requestAnimationFrame(()=>requestAnimationFrame(connectAfterPaint))}
if(document.readyState==='complete')afterPaint();else window.addEventListener('load',afterPaint,{once:true});
requestAnimationFrame(animate);
