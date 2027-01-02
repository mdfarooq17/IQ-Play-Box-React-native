"""Real browser offline QA: no remote resources, actual pointer gestures, host pause,
resume from original shot checkpoint, finish level, local profile isolation.
Run: CHROMIUM_PATH=/path/to/chromium python Games/bubbles/test_offline.py
"""
import json,os,time,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

D=Path(__file__).resolve().parent
ROOT=D.parents[1]
LEVELS=json.loads((D/'levels.json').read_text())
BUNDLES=json.loads(Path(sys.argv[1]).read_text().removeprefix('export const bundles = ').removesuffix(' as const;\n')) if len(sys.argv)>1 else None
def bundle(saved=None):
    html=(D/'index.html').read_text()
    config={'protocol':'iqplaybox-game/1','sessionId':'bubbles-test','gameId':'bubbles','count':8,'saved':saved,'lifecycleAck':True}
    if BUNDLES is not None:
        assert BUNDLES['bubbles']['count']==8
        return BUNDLES['bubbles']['html'].replace('__CONFIG__',json.dumps(config))
    for key,value in [('/* CSS */',(D/'styles.css').read_text()),('/* SDK */',(ROOT/'SDK/bridge.js').read_text()),('__LEVELS__',(D/'levels.json').read_text()),('/* GAME */',(D/'game.js').read_text()),('__CONFIG__',json.dumps(config))]:
        assert html.count(key)==1,key
        html=html.replace(key,value)
    return html

def send(page,kind,i):
    page.evaluate("([type,i])=>document.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({...msgs[0],type,messageId:String(i)})}))",[kind,i])

def wait(page,expr,timeout=6000):
    deadline=time.monotonic()+timeout/1000
    while time.monotonic()<deadline:
        if page.evaluate(expr): return
        page.wait_for_timeout(30)
    raise AssertionError('Timed out: '+expr)

def saved(page):
    return page.evaluate("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload")

def boot(browser,state=None):
    page=browser.new_page(viewport={'width':390,'height':700},offline=True,is_mobile=True,has_touch=True,reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:errors.append(r.url))
    page.goto('about:blank')
    page.evaluate("window.msgs=[];window.ReactNativeWebView={postMessage:x=>msgs.push(JSON.parse(x))}")
    page.set_content(bundle(state))
    wait(page,"msgs[0]?.type==='GAME_READY'",timeout=10000)
    assert page.evaluate("msgs[0]?.type")=='GAME_READY',errors
    send(page,'HOST_RESUME',1)
    assert page.evaluate("msgs.some(m=>m.type==='HOST_STATE_ACK'&&m.payload.paused===false&&m.payload.hostMessageId==='1')"),errors
    assert page.evaluate("msgs.at(-1)?.type")=='CHECKPOINT_SAVE',errors
    return page,errors

def frame(page,w,h):
    page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(200)
    for name in ['#board','.game-header','.hud','.game-tip']:
        b=page.locator(name).bounding_box()
        assert b and b['x']>=-1 and b['y']>=-1 and b['x']+b['width']<=w+1 and b['y']+b['height']<=h+1,(w,h,name,b)
    b=page.locator('#board').bounding_box()
    assert abs(b['height']/b['width']-1.18)<.01,b

def shot(page,x):
    # Choose a real integer screen tap near the independently solved trajectory.
    # Match the ideal resulting board despite device-pixel rounding.
    result=page.evaluate("""(x)=>{
      const rect=canvas.getBoundingClientRect();
      function simulate(tx,ty){
        const c=new BubbleBoard(board.level);c.cells=new Map(board.cells);c.shots=board.shots;c.next=board.next;c.removed=board.removed;c.combo=board.combo;c.lostLine=board.lostLine;
        c.shoot({x:tx,y:ty});for(let n=0;c.flight&&n<200;n++)c.tick();
        return {cell:c.encodeCells(),score:c.score,next:c.next,shots:c.shots,result:c.result()}
      }
      const target=simulate(x,.91),key=JSON.stringify(target);
      const px=Math.round(rect.left+x*rect.width),py=Math.round(rect.top+.91*rect.width);
      for(let d=0;d<=15;d++)for(const s of [1,-1])for(const oy of [0,1,-1,2,-2]){
        const cx=px+d*s,cy=py+oy;
        if(cx<rect.left||cx>rect.right||cy<rect.top||cy>rect.bottom)continue;
        if(JSON.stringify(simulate((cx-rect.left)/rect.width,(cy-rect.top)/rect.width))===key)return {x:cx,y:cy,target};
      }
      return null
    }""",x)
    assert result is not None,('No screen-coordinate equivalent for solved trajectory',x)
    return result

def observed(page):
    return page.evaluate("({cell:board.encodeCells(),score:board.score,next:board.next,shots:board.shots,result:board.result()})")

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox'])
    page,errors=boot(b)
    assert page.locator('#levelList button').count()==8
    assert page.locator('#levelList button:disabled').count()==0
    page.get_by_role('button',name='Level 1',exact=True).tap()
    assert page.locator('#left').inner_text()=='26' and page.locator('#shots').inner_text()=='25'
    assert page.evaluate("JSON.stringify([...board.cells])")==json.dumps(LEVELS[0]['cells'],separators=(',',':'))
    for w,h in [(320,520),(390,700),(720,360)]:
        frame(page,w,h)
    frame(page,390,700)
    # Real drag shows the guide; release begins an original shot.
    first=shot(page,.05)
    rect=page.locator('#board').bounding_box()
    page.mouse.move(rect['x']+rect['width']*.5,rect['y']+rect['width']*.5)
    page.mouse.down()
    page.mouse.move(first['x'],first['y'],steps=4)
    assert page.evaluate('aim!==null && board.guide(aim).length>0')
    page.mouse.up()
    wait(page,'board.flight!==null')
    send(page,'HOST_PAUSE',2)
    assert page.evaluate("msgs.at(-1).type==='HOST_STATE_ACK'&&msgs.at(-1).payload.paused===true")
    before=page.evaluate('JSON.stringify(board.flight)')
    page.wait_for_timeout(250)
    assert page.evaluate('JSON.stringify(board.flight)')==before
    assert page.evaluate("document.body.inert!==true")
    state=saved(page);assert state['flight'] is not None and state['shots']==24
    assert len(json.dumps(state))<900
    page.close();assert not errors,errors
    # Restore the same accepted trajectory (initial shot is replayed, no double shot).
    page,errors=boot(b,state)
    wait(page,'board.flight===null')
    assert observed(page)==first['target'],(observed(page),first['target'])
    for x in [.37,.34,.1,.39,.14,.14,.01,.28,.54]:
        target=shot(page,x)
        page.touchscreen.tap(target['x'],target['y'])
        wait(page,'board.flight!==null')
        wait(page,'board.flight===null')
        assert observed(page)==target['target'],(x,observed(page),target['target'])
    assert page.locator('#modalTitle').inner_text()=='Level cleared!'
    state=saved(page);assert state['completed']==1 and state['best'][0]==540,state
    page.close();assert not errors,errors
    page,errors=boot(b,state)
    assert page.locator('#modalTitle').inner_text()=='Level cleared!'
    page.get_by_role('button',name='Next level',exact=True).tap()
    assert page.locator('#levelLabel').inner_text()=='LEVEL 2 / 8'
    assert saved(page)['best'][0]==540
    page.close();assert not errors,errors
    page,errors=boot(b)
    assert saved(page)['completed']==0 and saved(page)['best']==[0]*8
    send(page,'HOST_PAUSE',2)
    page.get_by_role('button',name='Level 1',exact=True).focus()
    page.keyboard.press('Enter')
    assert page.locator('#home').is_visible()
    send(page,'HOST_RESUME',3)
    page.keyboard.press('Enter')
    assert page.locator('#game').is_visible()
    page.close();assert not errors,errors
    b.close()
    print('Bubble Shooter: all 8 selectors unlocked, original initial fixture, 320×520/390×700/720×360, real aim drag and touch shots, bank/cluster gameplay, host pause, in-flight replay, level 1 win score 540, result reload + next, independent profile PASS')
