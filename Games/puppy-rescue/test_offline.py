"""Exercise the recovered V6 game via actual touch and native bridge protocol."""
import json, pathlib, time, os, sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent
levels=json.loads((root/'levels.json').read_text())
bundles=json.loads(pathlib.Path(sys.argv[1]).read_text().split(' = ',1)[1].rsplit(' as const',1)[0])
template=bundles['puppy-rescue']['html']
assert bundles['puppy-rescue']['count']==len(levels)==24
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':360,'height':640},offline=True,is_mobile=True,has_touch=True)
    cdp=page.context.new_cdp_session(page)
    errors=[]; requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    def wait_js(expr,timeout=12000):
        deadline=time.monotonic()+timeout/1000
        while time.monotonic()<deadline:
            if page.evaluate(expr):return
            page.wait_for_timeout(80)
        raise AssertionError('timeout '+expr+' errors='+str(errors))
    def last():
        return page.evaluate("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1)?.payload")
    def send(t,i,payload=None):
        page.evaluate("([type,id,payload])=>document.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({...msgs[0],type,messageId:String(id),payload})}))",[t,i,payload])
    def boot(saved=None,rewards=False):
        page.goto('about:blank')
        page.evaluate("window.msgs=[];window.ReactNativeWebView={postMessage:x=>msgs.push(JSON.parse(x))}")
        page.set_content(template.replace('__CONFIG__',json.dumps(dict(protocol='iqplaybox-game/1',sessionId='puppy-test',gameId='puppy-rescue',count=24,saved=saved,testRewards=rewards,lifecycleAck=True))))
        wait_js("msgs.some(m=>m.type==='GAME_READY')")
        send('HOST_RESUME',1)
        wait_js("msgs.some(m=>m.type==='CHECKPOINT_SAVE')")
    def button(name):return page.get_by_role('button',name=name,exact=True)
    def pick(i):
        button(f'Level {i}: {levels[i-1]["name"]}').tap()
        page.wait_for_timeout(250)
        assert last()['level']==i and last()['screen']=='draw'
    def touch(path,finish=True):
        box=page.locator('.board').bounding_box()
        for n,(x,y) in enumerate(path):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart' if not n else 'touchMove','touchPoints':[{'x':box['x']+box['width']*x/360,'y':box['y']+box['height']*y/448,'id':1}]})
            page.wait_for_timeout(80)
        if finish:cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    boot()
    assert page.locator('.lv').count()==24 and not any(last()['stars'])
    pick(1); assert page.locator('.clock span').inner_text()=='4s'
    # Real pointer continues after a bank blocks its vertical path. Read rendered
    # canvas pixels, not private physics flags, while the finger is still down.
    touch([[60,180],[60,250],[120,201]],False)
    page.wait_for_timeout(250)
    pixels=page.evaluate("""()=>{const b=document.querySelector('#host>div').shadowRoot.querySelector('.board');
      const c=b.querySelector('canvas'),ctx=c.getContext('2d'),r=c.getBoundingClientRect(),a=b.getBoundingClientRect();
      function ink(x,y){let n=0;for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
        const p=ctx.getImageData(Math.round((a.left+(x+dx)*a.width/360-r.left)*c.width/r.width),
          Math.round((a.top+(y+dy)*a.height/448-r.top)*c.height/r.height),1,1).data;
        if(p[0]<85&&p[1]<85&&p[2]>p[0]+5&&p[3]>200)n++}return n}
      return [ink(60,195),ink(60,230),ink(105,202)]}""")
    assert pixels[0]>0 and pixels[1]==0 and pixels[2]>0,pixels
    cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]})
    button('Restart rescue').tap();page.wait_for_timeout(250)
    print('real held touch line blocked by wall, then continued past wall')
    # A held finger when the host backgrounds/pauses must not launch on release.
    touch([[72,203],[275,203]],False);send('HOST_PAUSE',2)
    wait_js("msgs.some(m=>m.type==='HOST_STATE_ACK'&&m.payload.paused)")
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    page.wait_for_timeout(1000);send('HOST_RESUME',3)
    page.wait_for_timeout(250)
    assert page.locator('.clock span').inner_text()=='4s' and button('Hint').is_enabled()
    assert page.get_by_role('dialog').count()==0
    print('held pointer canceled during acknowledged background pause; release cannot start timer')
    touch([[120,180],[140,180]])
    page.get_by_role('dialog').wait_for(timeout=20000)
    assert 'bee' in page.locator('.result p').inner_text().lower() and last()['screen']=='lost'
    assert button('Try again').is_visible() and button('Show hint').is_visible()
    assert button('Preview hint').count()==0
    print('actual drawn gap lost')
    button('Try again').tap();page.wait_for_timeout(250)
    touch(levels[0]['shelters'])
    page.wait_for_timeout(500);send('HOST_PAUSE',4)
    frozen=page.locator('.clock span').inner_text();page.wait_for_timeout(1600)
    assert page.locator('.clock span').inner_text()==frozen and page.get_by_role('dialog').count()==0
    send('HOST_RESUME',5)
    page.get_by_role('dialog',name='Puppy saved!').wait_for(timeout=20000)
    assert last()['stars'][0]==3,last()
    assert page.get_by_role('img',name='3 out of 3 stars').is_visible()
    won=last();button('Next level').tap();button('Hint').tap();saved=last()
    assert saved['level']==2 and saved['hint'] and saved['usedHint'] and saved['stars'][0]==3
    boot(saved)
    assert last()==saved and button('Hide').is_visible()
    print('real touch safe roof, pause/resume, win, next level and durable profile')
    button('Level map').tap()
    for i in [2,3,4,16]:
        pick(i);assert page.locator('.clock span').inner_text()==('4s' if i<4 else '5s')
        if i==16:
            touch([[89,184],[162,159],[190,159],[265,157]])
            page.get_by_role('dialog',name='Puppies saved!').wait_for(timeout=20000)
            assert last()['stars'][15]==3
            print('actual Level 16 near-wall sealed roof survives original 5s')
            button('Map').tap()
        else:button('Level map').tap()
    for w,h in [(320,480),(390,700),(720,350)]:
        page.set_viewport_size({'width':w,'height':h})
        pick(24)
        box=page.locator('.board').bounding_box()
        assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=w+1 and box['y']+box['height']<=h+1,box
        assert page.locator('.clock span').inner_text()=='5s'
        button('Level map').tap()
    page.set_viewport_size({'width':360,'height':640})
    boot(None,True);assert not any(last()['stars']);pick(1);touch([[120,180],[140,180]])
    page.get_by_role('dialog').wait_for(timeout=20000)
    button('Preview hint').tap();wait_js("msgs.at(-1).type==='TEST_REWARD_REQUEST'")
    send('HOST_TEST_REWARD',2,{'approved':False});page.wait_for_timeout(200)
    assert page.get_by_role('dialog').is_visible()
    button('Preview hint').tap();wait_js("msgs.at(-1).type==='TEST_REWARD_REQUEST'")
    send('HOST_TEST_REWARD',3,{'approved':True});page.wait_for_timeout(200)
    assert last()['hint'] and last()['usedHint'] and button('Hide').is_visible()
    assert page.evaluate("msgs.some(m=>m.type==='HOST_STATE_ACK'&&!m.payload.paused)")
    assert not errors,errors
    assert not any(x.startswith(('http:','https:')) for x in requests),requests
    print('24 levels reachable, compact portrait/landscape, profile isolation, test-only reward deny/approve, zero remote requests')
    browser.close()
