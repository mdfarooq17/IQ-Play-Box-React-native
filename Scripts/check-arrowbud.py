"""Actual locally bundled Arrowbud WebGL, touch and SDK checkpoint checks.

Chrome is forced to software WebGL in CI. The test must get a real context,
visible coloured geometry and genuine touch events; no mocked renderer.
"""
import json,math,os,sys
from playwright.sync_api import sync_playwright

source=sys.argv[1] if len(sys.argv)>1 else 'IQ-Play-Box-App/src/gameBundle.ts'
bundles=json.loads(open(source).read().split(' = ',1)[1].split(' as const')[0])
bundle=bundles['arrowbud']
assert bundle['count']==40 and bundles['arrow-escape']['count']==30

with sync_playwright() as p:
    opts={'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {'channel':'chrome'}
    args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
    if os.environ.get('CHROMIUM_PATH')=='/tmp/chromium':args+=['--single-process','--no-zygote']
    b=p.chromium.launch(**opts,args=args)
    page=b.new_page(viewport={'width':360,'height':600},offline=True,has_touch=True,is_mobile=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:errors.append('Unexpected request '+r.url))

    def send(t,i,payload=None):
        page.evaluate("([type,id,payload])=>document.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({...msgs[0],type,messageId:String(id),payload})}))",[t,i,payload or {}])
    def state():
        return page.evaluate("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1)?.payload")
    def boot(saved=None):
        page.goto('about:blank')
        page.evaluate("window.msgs=[];window.ReactNativeWebView={postMessage:x=>msgs.push(JSON.parse(x))}")
        page.set_content(bundle['html'].replace('__CONFIG__',json.dumps(dict(protocol='iqplaybox-game/1',sessionId='xyz',gameId='arrowbud',saved=saved))))
        assert page.evaluate("msgs[0]?.type")=='GAME_READY',errors
        # Real context / draw call evidence.
        assert page.evaluate("ren.getContext() && ren.info.render.calls>0")
        send('HOST_RESUME',1)
    def tap_button(sel):
        e=page.locator(sel);e.wait_for()
        box=e.bounding_box();assert box
        page.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)

    boot()
    print('Real context:',page.evaluate("ren.getContext().getParameter(ren.getContext().VERSION)"))
    tap_button('#play')
    assert page.locator('#lv').inner_text()=='Level 1'
    assert '10 left' in page.locator('#left').inner_text()
    if os.environ.get('ARROWBUD_SCREEN_DIR'): page.screenshot(path=os.environ['ARROWBUD_SCREEN_DIR']+'/level1.png')
    # Projection from the actual original surface, not stubbed geometry. Choose a
    # visible known-free arrow centre, and tap it through the browser touch API.
    xy=page.evaluate("""() => {
      G.updateMatrixWorld(true);cam.updateMatrixWorld(true);
      const a=arrows.find(a=>a.id===4);if(!a||blocker(a))throw Error('fixture invalid');
      const p=G.localToWorld(a.cells[1].p.clone()).project(cam);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2];
    }""")
    page.touchscreen.tap(*xy)
    page.wait_for_function('arrows.length===9')
    assert state()['removed']=='010',state()
    # Pause must block direct game taps as well as pointer-driven rotation.
    send('HOST_PAUSE',2)
    page.evaluate("tap(arrows.find(a=>!blocker(a)))")
    assert page.evaluate('arrows.length')==9
    send('HOST_RESUME',3)
    before=page.evaluate('G.quaternion.toArray()')
    page.mouse.move(180,300);page.mouse.down();page.mouse.move(235,320,steps=8);page.mouse.up()
    after=page.evaluate('G.quaternion.toArray()')
    assert before!=after,(before,after)
    if os.environ.get('ARROWBUD_SCREEN_DIR'): page.screenshot(path=os.environ['ARROWBUD_SCREEN_DIR']+'/rotated.png')
    saved=state()
    assert all(abs(a-b)<1e-5 for a,b in zip(saved['rotation'],after)),saved
    # Explicit model zoom, not document zoom.
    page.mouse.move(180,300);page.mouse.wheel(0,-300)
    page.wait_for_function('zoom<1')
    assert page.evaluate('visualViewport.scale')==1
    saved=state()
    assert saved['zoom']<1
    boot(saved)
    assert page.evaluate('arrows.length')==9
    assert page.evaluate('level')==1
    assert abs(page.evaluate('zoom')-saved['zoom'])<1e-4
    # All 40 actual boards are open for testing; solve their exact occupancy
    # graphs using the unchanged same-face blocker (one level rendered at once).
    page.evaluate("""()=>{for(let n=1;n<=40;n++){
      const sp=levels[n-1];build(sp);
      let remain=new Set(arrows);
      while(remain.size){let a=[...remain].find(a=>!blocker(a));if(!a)throw Error('unsolvable '+n);a.cells.forEach(c=>c.a=null);remain.delete(a)}
    }start(1)}""")
    page.evaluate("()=>{let a;while((a=arrows.find(a=>!blocker(a))))tap(a)}")
    assert state()['top']==2 and state()['stars'][0]==3
    page.wait_for_function("document.querySelector('#pop').style.display==='flex'",timeout=45000)
    assert 'Perfect Win!' in page.locator('#card').inner_text()
    done=state()
    boot(done)
    assert page.locator('#pop').is_visible()
    # The restored victory card has a finite entrance animation. Real touch must
    # target its stable button, not a stale bounding box from the first frame.
    page.locator('#card [data-a=p0]').tap(timeout=15000)
    page.wait_for_function('level===2',timeout=15000)
    assert page.locator('#lv').inner_text()=='Level 2'
    # Check hint eligibility and denial/approval through host. No fake sponsor.
    page.evaluate("hints=0;hud();hint()")
    assert page.evaluate("msgs.at(-1).type")=='TEST_REWARD_REQUEST'
    send('HOST_TEST_REWARD',2,{'approved':False})
    assert page.evaluate('hints')==0
    page.evaluate('hint()')
    send('HOST_TEST_REWARD',3,{'approved':True})
    assert page.evaluate('hints')==2
    for w,h in [(320,510),(390,720),(720,360)]:
        page.set_viewport_size({'width':w,'height':h})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.wait_for_function('([w,h])=>innerWidth===w && innerHeight===h && Math.abs(document.querySelector("#gl").getBoundingClientRect().width-w)<1',arg=[w,h],timeout=10000)
        assert abs(page.locator('#gl').bounding_box()['width']-w)<1
        assert page.locator('#game .bar').last.bounding_box()['y']>=0
    assert not errors,errors
    print('40 exact boards solvable; live WebGL touch, rotation/zoom, pause, restore, win and test rewards passed entirely offline.')
    b.close()
