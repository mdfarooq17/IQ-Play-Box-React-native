"""Offline module verification for original 100-level Traffic Escape.
Run from repository root: python Games/traffic/test_offline.py
Requires Playwright and a local Chromium executable.
"""
import json
import os
import time
import sys
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
BRIDGE=(ROOT/'SDK/bridge.js').read_text()
STORE=(ROOT/'Templates/native-app/gameStore.ts').read_text()
BUNDLES=json.loads(Path(sys.argv[1]).read_text().removeprefix('export const bundles = ').removesuffix(' as const;\n')) if len(sys.argv)>1 else None

def bundled(game,saved=None):
    folder=ROOT/'Games'/game
    config=dict(protocol='iqplaybox-game/1',sessionId='module-test',gameId=game,count=100,saved=saved,lifecycleAck=True)
    if BUNDLES is not None:
        assert BUNDLES[game]['count']==100
        return BUNDLES[game]['html'].replace('__CONFIG__',json.dumps(config))
    html=(folder/'index.html').read_text()
    for key,value in [('/* CSS */',(folder/'styles.css').read_text()),('/* SDK */',BRIDGE),
            ('__LEVELS__',(folder/'levels.json').read_text()),('/* GAME */',(folder/'game.js').read_text()),
            ('__CONFIG__',json.dumps(config))]:
        assert html.count(key)==1
        html=html.replace(key,value)
    return html

def boot(browser,game,saved=None):
    page=browser.new_page(viewport={'width':390,'height':700},offline=True,is_mobile=True,has_touch=True,reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:errors.append(r.url))
    page.goto('about:blank')
    page.evaluate("window.msgs=[];window.ReactNativeWebView={postMessage:x=>msgs.push(JSON.parse(x))}")
    page.set_content(bundled(game,saved))
    wait(page,"msgs[0]?.type==='GAME_READY'",timeout=10000)
    assert page.evaluate("msgs[0]?.type")=='GAME_READY',errors
    if saved is None:
        assert page.locator('#play').inner_text()=='Play level 1'
        assert page.locator('#homeMap .node').count()==10
    send(page,'HOST_RESUME',1)
    assert page.evaluate("msgs.some(m=>m.type==='HOST_STATE_ACK'&&m.payload.paused===false&&m.payload.hostMessageId==='1')"),errors
    assert page.evaluate("msgs.at(-1)?.type")=='CHECKPOINT_SAVE',errors
    return page,errors

def send(page,type,i,approved=None):
    page.evaluate("([type,i,approved])=>document.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({...msgs[0],type,messageId:String(i),payload:{approved}})}))",[type,i,approved])

def saved(page):
    return page.evaluate("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload")

def frames(page,width,height,selector,controls):
    page.set_viewport_size({'width':width,'height':height})
    page.wait_for_timeout(200)
    for name in [selector,*controls]:
        b=page.locator(name).bounding_box()
        assert b and b['x']>=-1 and b['y']>=-1 and b['x']+b['width']<=width+1 and b['y']+b['height']<=height+1,(width,height,name,b)

def wait(page,expr,arg=None,timeout=5000):
    deadline=time.monotonic()+timeout/1000
    while time.monotonic()<deadline:
        if page.evaluate(expr,arg): return
        page.wait_for_timeout(50)
    raise AssertionError('Timed out: '+expr)

def tap_canvas(page,selector,x,y,w,h):
    b=page.locator(selector).evaluate('(el)=>{let r=el.getBoundingClientRect();return {x:r.x+el.clientLeft,y:r.y+el.clientTop,width:el.clientWidth,height:el.clientHeight}}')
    page.touchscreen.tap(b['x']+b['width']*x/w,b['y']+b['height']*y/h)

def traffic(browser):
    p,errors=boot(browser,'traffic')
    p.get_by_role('button',name='All chapters').tap()
    assert p.locator('#levels button.node').count()==100
    assert p.locator('#levels button.node:disabled').count()==0
    # Tap level one through the actual catalog entry.
    p.get_by_role('button',name='Level 1',exact=True).tap()
    for w,h in [(320,520),(390,700),(720,360)]:
        frames(p,w,h,'#board',['#game .gamehead','#game .gameactions'])
    p.set_viewport_size({'width':390,'height':700})
    p.wait_for_timeout(200)
    assert p.evaluate('cars.length')>0
    # Mid-animation host pause must prevent movement and checkpoint mutation.
    c=p.evaluate("(()=>{const c=cars.find(v=>safe(v));return {x:c.x,y:c.y,id:c.id}})()")
    tap_canvas(p,'#board',c['x'],c['y'],420,520)
    wait(p,'busy')
    send(p,'HOST_PAUSE',2)
    assert p.get_by_role('img',name='Traffic puzzle board').count()==0
    assert p.locator('#traffic-content').get_attribute('aria-hidden')=='true'
    state=p.evaluate('JSON.stringify(cars.map(c=>[c.x,c.y]))')
    p.wait_for_timeout(250)
    assert p.evaluate('JSON.stringify(cars.map(c=>[c.x,c.y]))')==state
    send(p,'HOST_RESUME',3)
    assert p.get_by_role('img',name='Traffic puzzle board').count()==1
    assert p.evaluate("document.activeElement.id==='level'")
    wait(p,'!busy',timeout=5000)
    cp=saved(p); assert cp['removed']==[c['id']],cp
    assert len(json.dumps(cp))<900,cp
    p.close();assert not errors,errors
    p,errors=boot(browser,'traffic',cp)
    assert p.evaluate('removed.length')==1 and p.evaluate('cars.length')==p.evaluate('total-1')
    # Declined preview reward never grants hints. Approved response grants exactly two.
    for _ in range(3): p.locator('.hintbtn').tap()
    assert p.evaluate('hints')==0
    p.locator('.hintbtn').tap();p.get_by_role('button',name='Get 2 hints',exact=True).tap()
    assert p.evaluate("msgs.at(-1).type")=='TEST_REWARD_REQUEST'
    send(p,'HOST_TEST_REWARD',2,False)
    assert p.evaluate('hints')==0
    p.locator('.hintbtn').tap();p.get_by_role('button',name='Get 2 hints',exact=True).tap()
    send(p,'HOST_TEST_REWARD',3,True)
    assert p.evaluate('hints')==2 and p.evaluate('hintAds')==1
    # Solve actual remaining first-level moves from the visible board.
    while p.evaluate('cars.length'):
        c=p.evaluate("(()=>{const c=cars.find(v=>safe(v));return {x:c.x,y:c.y}})()")
        tap_canvas(p,'#board',c['x'],c['y'],420,520);wait(p,'!busy',timeout=5500)
    assert p.locator('#dialog h2').inner_text()=='Level complete!'
    cp=saved(p); assert cp['stars'][0]=='3'
    p.close();assert not errors,errors
    # A different profile boot does not inherit completion.
    p,errors=boot(browser,'traffic')
    assert saved(p)['stars']=='0'*100
    # All 100 seed-produced boards have a valid reverse insertion solution.
    result=p.evaluate("""()=>{let counts=[];for(let i=1;i<=100;i++){const list=generate(i);if(!list.length)throw Error('empty '+i);counts.push(list.length);while(list.length){const c=list.at(-1);if(!safe(c,list))throw Error('blocked '+i);list.pop()}}return counts}""")
    assert result==json.loads(re.search(r'const trafficCounts = (\[.*?\]);',STORE).group(1)), 'native traffic bounds drifted from game'
    p.close();assert not errors,errors
    print('Traffic: all 100 generated routes have a solution; counts',min(result),'-',max(result),'; tap, pause, reload, profile separation, reward deny/approve, result and viewports PASS')

def keyboard_lifecycle(browser,game):
    p,errors=boot(browser,game)
    # Real Chromium AX tree: underlying controls are hidden while native
    # overlay covers them, not merely disabled for pointer events.
    cdp=p.context.new_cdp_session(p)
    def ax_names():
        return {n.get('name',{}).get('value','') for n in cdp.send('Accessibility.getFullAXTree')['nodes'] if not n.get('ignored')}
    assert 'Play level 1' in ax_names()
    assert p.evaluate("document.activeElement.id==='traffic-home-heading'")
    p.locator('#play').focus()
    send(p,'HOST_PAUSE',2)
    assert p.evaluate("document.activeElement!==document.getElementById('play')")
    assert 'Play level 1' not in ax_names()
    assert p.get_by_role('button',name='Play level 1').count()==0
    p.keyboard.press('Tab');p.keyboard.press('Enter')
    p.wait_for_timeout(150)
    assert p.locator('#home').is_visible() and not p.locator('#game').is_visible()
    assert p.evaluate("msgs.some(m=>m.type==='HOST_STATE_ACK'&&m.payload.paused===true&&m.payload.hostMessageId==='2')")
    send(p,'HOST_RESUME',3)
    assert 'Play level 1' in ax_names()
    assert p.get_by_role('button',name='Play level 1').count()==1
    assert p.evaluate("document.activeElement.id==='traffic-home-heading'")
    assert p.locator('#home').is_visible()
    p.locator('#play').focus()
    p.keyboard.press('Enter')
    p.wait_for_timeout(150)
    assert p.locator('#game').is_visible()
    assert p.evaluate("msgs.some(m=>m.type==='HOST_STATE_ACK'&&m.payload.paused===false&&m.payload.hostMessageId==='3')")
    p.close();assert not errors,errors
    print(game, 'AX tree hidden, focus blurred, keyboard blocked during ACKed pause and noninteractive heading focus restored after resume PASS')

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-gpu'])
        traffic(b)
        keyboard_lifecycle(b,'traffic')
        b.close()
