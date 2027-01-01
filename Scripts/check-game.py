import json
from playwright.sync_api import sync_playwright
import sys,os
bundles=json.loads(open(sys.argv[1] if len(sys.argv)>1 else 'IQ-Play-Box-App/src/gameBundle.ts').read().split(' = ',1)[1].split(' as const')[0])
bundle=bundles['glow-grid']
levels=json.load(open('Games/glow-grid/levels.json'))
with sync_playwright() as p:
 b=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {'channel':'chrome'}))
 page=b.new_page(viewport={'width':360,'height':630},offline=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:errors.append(r.url))
 def send(t,i):
  page.evaluate("([type,id])=>document.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({...msgs[0],type,messageId:String(id)})}))",[t,i])
 def boot(saved=None):
  page.goto('about:blank')
  page.evaluate("window.msgs=[];window.ReactNativeWebView={postMessage:x=>msgs.push(JSON.parse(x))}")
  page.set_content(bundle['html'].replace('__CONFIG__',json.dumps(dict(protocol='iqplaybox-game/1',sessionId='abc',gameId='glow-grid',saved=saved))))
  assert page.evaluate("msgs[0]?.type")=='GAME_READY',errors
  send('HOST_RESUME',1)
 boot()

 page.locator('#board button').first.click()
 saved=page.evaluate('msgs.at(-1).payload')
 boot(saved)
 assert page.locator('#moves').inner_text()=='1 move'
 page.click('#reset')
 send('HOST_PAUSE',2)
 page.evaluate("document.querySelector('#board button').click()")
 assert page.locator('#moves').inner_text()=='0 moves'
 send('HOST_RESUME',3)
 for n,solution in enumerate(levels):
  if n==4: page.set_viewport_size({'width':700,'height':330})
  for i in solution: page.locator('#board button').nth(i).click(timeout=5000)
  state=page.evaluate('msgs.at(-1).payload')
  assert state['bits']==511 and state['level']==n
  if n==2: boot(state)
  page.click('#next',timeout=5000)
 assert page.evaluate('msgs.at(-1).payload.level')==0
 assert not errors,errors
 print('12 levels solved offline, pause, restore, reset, replay passed')

 # Use a fresh mobile-like page for 2D Arrow Escape.
 page=b.new_page(viewport={'width':360,'height':600},offline=True,is_mobile=True,has_touch=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:errors.append(r.url))
 bundle=bundles['arrow-escape']
 def boot_arrow(saved=None):
  page.goto('about:blank')
  page.evaluate("window.msgs=[];window.ReactNativeWebView={postMessage:x=>msgs.push(JSON.parse(x))}")
  page.set_content(bundle['html'].replace('__CONFIG__',json.dumps(dict(protocol='iqplaybox-game/1',sessionId='xyz',gameId='arrow-escape',count=30,saved=saved))))
  assert page.evaluate("msgs[0]?.type")=='GAME_READY',errors
  send('HOST_RESUME',1)
 boot_arrow()
 assert page.locator('#list .maprow').count()==30
 page.locator('#home button').first.tap()
 page.evaluate("tap(arrows.find(a=>!blocked(a)).id)")
 saved=page.evaluate("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload")
 assert saved['screen']=='game' and len(saved['removed'])==1,saved
 boot_arrow(saved)
 assert page.evaluate('arrows.length')==page.evaluate('generate(1).length')-1
 assert page.locator('#label').inner_text()=='LEVEL 1'

 # A paused game must ignore taps.
 send('HOST_PAUSE',2)
 before=page.evaluate('arrows.length')
 page.evaluate('tap(arrows.find(a=>!blocked(a)).id)')
 assert page.evaluate('arrows.length')==before
 send('HOST_RESUME',3)

 # All original generated levels must clear; choose legal arrows while simulating
 # simultaneous taps, then verify the real end-level UI on level one.
 page.evaluate("""() => {
   const oldSize=size;for(let l=1;l<=30;l++){
    let generated=generate(l);let remaining=[...generated];
    while(remaining.length){
     const occ=new Map();
     remaining.forEach(a=>a.p.forEach(p=>occ.set(key(p),a.id)));
     const index=remaining.findIndex(a=>ray(a.p.at(-1),a.d).every(p=>!occ.has(key(p))||occ.get(key(p))===a.id));
     if(index<0)throw new Error('unsolvable '+l);
     remaining.splice(index,1)
    }
   }size=oldSize;
 }""")
 page.evaluate("""() => {let a;while((a=arrows.find(a=>!blocked(a))))tap(a.id);}""")
 page.locator('#next').wait_for(timeout=5000)
 state=page.evaluate("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload")
 assert state['unlocked']==2 and state['stars'][0]==3,state
 # Actual modal and restore from a finished level.
 boot_arrow(state)
 assert page.locator('#next').is_visible()
 page.locator('#next').tap()
 assert page.locator('#label').inner_text()=='LEVEL 2'
 # Exhaust hints, request preview reward, decline and continue through native protocol.
 page.locator('#hintBtn').tap()
 page.locator('#hintBtn').tap()
 page.locator('#hintBtn').tap()
 assert page.evaluate("msgs.at(-1).type")=='TEST_REWARD_REQUEST'
 page.evaluate("document.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({...msgs[0],type:'HOST_TEST_REWARD',messageId:'2',payload:{approved:false}})}))")
 assert page.evaluate('hints')==0
 page.locator('#hintBtn').tap()
 page.evaluate("document.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({...msgs[0],type:'HOST_TEST_REWARD',messageId:'3',payload:{approved:true}})}))")
 assert page.evaluate('hints')==3
 # viewport safety at portrait and landscape phone sizes.
 for w,h in [(320,520),(390,720),(720,360)]:
  page.set_viewport_size({'width':w,'height':h})
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  box=page.locator('#board').bounding_box()
  assert box and box['width']<=w and box['height']<=h,box
 assert not errors,errors
 print('Arrow Escape: 30 deterministic levels solvable, mobile viewport, live completion, save/reload, pause and test reward passed')
