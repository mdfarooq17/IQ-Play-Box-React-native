"""Offline module verification for two recovered original 100-level games.
Run from repository root: python Games/traffic/test_offline.py
Requires Playwright and a local Chromium executable.
"""
import json
import os
import time
import sys
import re
import math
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
        assert page.locator('#play').inner_text()==('Play level 1' if game=='traffic' else 'PLAY LEVEL 1')
        assert page.locator('#homeMap .node' if game=='traffic' else '#levels button').count()==(10 if game=='traffic' else 100)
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
    state=p.evaluate('JSON.stringify(cars.map(c=>[c.x,c.y]))')
    p.wait_for_timeout(250)
    assert p.evaluate('JSON.stringify(cars.map(c=>[c.x,c.y]))')==state
    send(p,'HOST_RESUME',3)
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

def bus(browser):
    p,errors=boot(browser,'bus-jam')
    assert p.locator('#levels button').count()==100
    assert p.locator('#levels button:disabled').count()==0
    p.locator('#levels button').first.tap()
    for w,h in [(320,520),(390,700),(720,360)]:
        frames(p,w,h,'#cv',['#game header','#game footer'])
    p.set_viewport_size({'width':390,'height':700})
    p.wait_for_timeout(200)
    # Low-resource bus render regression: no repeated rasterization while
    # the board is static, real movement still runs independently at original dt.
    p.evaluate("(()=>{const original=draw;window.drawCalls=0;draw=function(){window.drawCalls++;return original()}})()")
    p.wait_for_timeout(500)
    assert p.evaluate('drawCalls')==0,'idle board was repeatedly redrawn'
    p.evaluate('window.drawStart=performance.now()')
    car=p.evaluate("(()=>{const v=vehicles[0];return {x:v.x,y:v.y,id:v.id}})()")
    tap_canvas(p,'#cv',car['x'],car['y'],480,690)
    wait(p,"vehicles[0].state!=='lot'")
    p.wait_for_timeout(350)
    draws,elapsed=p.evaluate('[drawCalls,performance.now()-window.drawStart]')
    assert 1<=draws<=math.ceil(elapsed*30/1000)+2,('movement missing or exceeded 30fps render cap',draws,elapsed)
    print(f'Bus low-resource raster: idle 0 draws, motion {draws} draws/{elapsed:.0f}ms')
    send(p,'HOST_PAUSE',2)
    old=p.evaluate("JSON.stringify(vehicles.map(v=>[v.state,v.tx,v.ty,v.filled]))")
    p.wait_for_timeout(250)
    assert p.evaluate("JSON.stringify(vehicles.map(v=>[v.state,v.tx,v.ty,v.filled]))")==old
    cp=saved(p); assert cp['stands'][0][0]==car['id']
    send(p,'HOST_RESUME',3)
    p.close();assert not errors,errors
    p,errors=boot(browser,'bus-jam',cp)
    assert p.evaluate("vehicles[0].state")=='stand'
    # Play the original generated departure order; let boarding/departure settle.
    for i in range(1,p.evaluate('vehicles.length')):
        wait(p,"slots.includes(null)",timeout=15000)
        v=p.evaluate("(i)=>({x:vehicles[i].x,y:vehicles[i].y})",i)
        tap_canvas(p,'#cv',v['x'],v['y'],480,690)
        wait(p,"(i)=>vehicles[i].state!=='lot'",i,timeout=5000)
    wait(p,"!active",timeout=35000)
    assert p.locator('#modal h2').first.inner_text()=='AMAZING!'
    cp=saved(p);assert cp['stars'][0]=='3' and len(cp['gone'])==5,cp
    p.close();assert not errors,errors
    p,errors=boot(browser,'bus-jam')
    assert saved(p)['stars']=='0'*100
    # Three real blocked taps, decline and then approve an extra heart.
    p.evaluate('start(10)')
    p.wait_for_timeout(200)
    v=p.evaluate("(()=>{let v=vehicles.find(v=>blocked(v));return {id:v.id,x:v.x,y:v.y}})()")
    for i in range(3):
        tap_canvas(p,'#cv',v['x'],v['y'],480,690)
        wait(p,"(id)=>vehicles[id].hit>0",v['id'])
        wait(p,"(id)=>vehicles[id].hit===0",v['id'])
    assert p.evaluate('hearts')==0
    p.get_by_role('button',name='Preview reward · +1 heart').tap()
    assert p.evaluate("msgs.at(-1).type")=='TEST_REWARD_REQUEST'
    send(p,'HOST_TEST_REWARD',2,False)
    assert p.evaluate('hearts')==0
    p.get_by_role('button',name='Preview reward · +1 heart').tap()
    send(p,'HOST_TEST_REWARD',3,True)
    assert p.evaluate('hearts')==1 and p.evaluate('heartUsed')
    # Verify original generated direction order and capacity/color consistency all 100.
    result=p.evaluate("""()=>{let counts=[];for(let l=1;l<=100;l++){let [vs,q]=generate(l);counts.push(vs.length);
    if(vs.reduce((n,v)=>n+v.cap,0)!==q.length)throw Error('capacity '+l);
    for(let i=0;i<vs.length;i++){let v=vs[i];
      if(vs.slice(i+1).some(o=>v.dx?Math.abs(o.y-v.y)<1&&(o.x-v.x)*v.dx>0:Math.abs(o.x-v.x)<1&&(o.y-v.y)*v.dy>0))throw Error('blocked '+l);
    }
    for(let color=0;color<10;color++)if(vs.filter(v=>v.color===color).reduce((n,v)=>n+v.cap,0)!==q.filter(c=>c===color).length)throw Error('color '+l);
    }return counts}""")
    capacities=p.evaluate("Array.from({length:100},(_,i)=>generate(i+1)[0].map(v=>v.cap).join(''))")
    assert capacities==json.loads(re.search(r'const busCapacities = (\[.*?\]);',STORE).group(1)), 'native bus capacities drifted from game'
    p.close();assert not errors,errors
    print('Bus: all 100 generated escape orders and rider counts/colors valid; counts',min(result),'-',max(result),'; tap, pause, reload, profile separation, completion, real collision reward deny/approve and viewports PASS')

def keyboard_lifecycle(browser,game):
    p,errors=boot(browser,game)
    send(p,'HOST_PAUSE',2)
    p.locator('#play').focus()
    p.keyboard.press('Enter')
    p.wait_for_timeout(150)
    assert p.locator('#home').is_visible() and not p.locator('#game').is_visible()
    assert p.evaluate("msgs.some(m=>m.type==='HOST_STATE_ACK'&&m.payload.paused===true&&m.payload.hostMessageId==='2')")
    send(p,'HOST_RESUME',3)
    p.locator('#play').focus()
    p.keyboard.press('Enter')
    p.wait_for_timeout(150)
    assert p.locator('#game').is_visible()
    assert p.evaluate("msgs.some(m=>m.type==='HOST_STATE_ACK'&&m.payload.paused===false&&m.payload.hostMessageId==='3')")
    p.close();assert not errors,errors
    print(game, 'keyboard blocked during ACKed host pause and functional after resume PASS')

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-gpu'])
        traffic(b)
        bus(b)
        keyboard_lifecycle(b,'traffic')
        keyboard_lifecycle(b,'bus-jam')
        b.close()
