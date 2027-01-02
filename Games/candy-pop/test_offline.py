"""Offline browser integration for original Candy Pop v3; no native host edits."""
import json, pathlib, time, os, sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent
levels=json.loads((root/'levels.json').read_text())
assert len(levels)==100 and [l['id'] for l in levels]==list(range(1,101))
assert all(len(l['layout'])==7 and all(len(row)==7 for row in l['layout']) for l in levels)
template=(root/'index.html').read_text().replace('/* CSS */',(root/'styles.css').read_text()).replace('/* SDK */',(root.parent.parent/'SDK/bridge.js').read_text()).replace('__LEVELS__',json.dumps(levels)).replace('/* GAME */',(root/'game.js').read_text())
template=template.replace('/* VENDOR */','/*\n'+(root/'assets/PHASER-LICENSE.txt').read_text()+'\n*/\n'+(root/'assets/phaser.min.js').read_text())
if len(sys.argv)>1:
    bundles=json.loads(pathlib.Path(sys.argv[1]).read_text().split(' = ',1)[1].split(' as const')[0])
    assert bundles['candy-pop']['count']==100
    template=bundles['candy-pop']['html']
with sync_playwright() as p:
    browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {'channel':'chrome'}),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':360,'height':600},offline=True,is_mobile=True,has_touch=True)
    errors=[]; requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    page.on('console',lambda m: print('console error:',m.text) if m.type=='error' else None)
    def wait_js(expr,timeout=12000):
        deadline=time.monotonic()+timeout/1000
        while time.monotonic()<deadline:
            if page.evaluate(expr):return
            page.wait_for_timeout(80)
        raise AssertionError('timeout '+expr+' last='+str(last())+' errors='+str(errors))
    def send(t,i,payload=None):
        page.evaluate("([type,id,payload])=>document.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({...msgs[0],type,messageId:String(id),payload})}))",[t,i,payload])
    def boot(saved=None,test_rewards=False,seed=None):
        page.goto('about:blank')
        if seed is not None:
            page.evaluate("(seed)=>{let s=seed;Math.random=()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)}",seed)
        page.evaluate("window.msgs=[];window.ReactNativeWebView={postMessage:x=>msgs.push(JSON.parse(x))}")
        page.set_content(template.replace('__CONFIG__',json.dumps(dict(protocol='iqplaybox-game/1',sessionId='candy-test',gameId='candy-pop',count=100,saved=saved,testRewards=test_rewards))))
        wait_js("msgs.some(m=>m.type==='GAME_READY')",timeout=8000)
        send('HOST_RESUME',1)
    def last():
        return page.evaluate("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1)?.payload")
    def canvas():
        page.locator('canvas').wait_for(timeout=8000)
        wait_js("msgs.some(m=>m.type==='CHECKPOINT_SAVE'&&m.payload.board.length===49)",timeout=8000)
        wait_js("!document.querySelector('.board-load')",timeout=8000)
    def coords(i):
        box=page.locator('canvas').bounding_box()
        r,c=divmod(i,7)
        # Scene tile size floor(348/7)=49, offset floor((364-343)/2)=10.
        return (box['x']+(34.5+49*c)*box['width']/364,box['y']+(34.5+49*r)*box['height']/364)
    def stable_pixels():
        # Compare the actual canvas after animation completion using the native
        # logical cell positions, including striped/candy-bomb marker pixels.
        # Waiting for stable pixels is independent of expected restore values.
        probe="""()=>{const c=document.querySelector('canvas'),g=c.getContext('2d');
          const pixels=[]; for(let r=0;r<7;r++)for(let k=0;k<7;k++){
            const x=Math.floor((34.5+49*k)*c.width/364),y=Math.floor((34.5+49*r)*c.height/364);
            const step=Math.max(1,Math.round(3*c.width/364));
            for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)
              pixels.push(...g.getImageData(x+dx*step,y+dy*step,1,1).data);
          }return pixels;}"""
        previous=None; stable=0; deadline=time.monotonic()+15
        while time.monotonic()<deadline:
            frame=page.evaluate(probe)
            if previous==frame:
                stable+=1
                if stable==3:return frame
            else:stable=0
            previous=frame
            page.wait_for_timeout(350)
        raise AssertionError('Candy canvas did not settle')
    def assert_same_pixels(before,after,label):
        # Canvas anti-aliasing may round one edge pixel by a few channel
        # values. No material difference for any sampled pixel across all 49
        # cells (independent tests measured at most 6 channel-sum rounding).
        # The full logical checkpoint comparison is exact.
        assert len(before)==len(after)==49*81*4
        changes=[sum(abs(a-b) for a,b in zip(before[i:i+4],after[i:i+4]))
                 for i in range(0,len(before),4)]
        assert not any(v>12 for v in changes),(label,'material pixel differences',sum(v>12 for v in changes),max(changes))
    def valid_swap(code):
        chars='012345ABCDEFGHIJKLMNOPQR'
        b=[chars.index(c)%6 if c in chars else -1 for c in code]
        def matched(a):
            return any(a[i]>=0 and (i%7<=4 and a[i]==a[i+1]==a[i+2] or i//7<=4 and a[i]==a[i+7]==a[i+14]) for i in range(49))
        for i in range(49):
            for j in (i+1,i+7):
                if j>=49 or j==i+1 and i%7==6 or min(b[i],b[j])<0:continue
                copy=b[:];copy[i],copy[j]=copy[j],copy[i]
                if matched(copy):return i,j
        return None
    # Seed only this test browser's fresh generation, not the shipped game.
    # Seed 42 reliably exercises gravity moving pre-existing sprites through
    # later-created board backgrounds, the native visual regression.
    boot(seed=42)
    assert page.get_by_role('button',name='Level 1',exact=True).count()==1
    assert page.locator('.level-node').count()==100
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.get_by_role('button',name='Level 1',exact=True).tap()
    canvas()
    if os.environ.get('CANDY_CAPTURE'):
        page.screenshot(path=os.environ.get('CANDY_CAPTURE'))
        page.locator('canvas').screenshot(path=os.environ.get('CANDY_CAPTURE')+'.board.png')
    before=last(); assert before['level']==1 and before['moves']==26 and len(before['board'])==49,before
    assert before['board']=='0101033312320033020210303100203212222310010323101',('seeded board drift',before['board'])
    a,b=2,9
    assert valid_swap(before['board'])==(a,b)
    page.touchscreen.tap(*coords(a));page.touchscreen.tap(*coords(b))
    wait_js("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload.moves===25",timeout=12000)
    moved=last();assert moved['score']>0 and moved['board']!=before['board'],moved
    assert len(json.dumps(moved))<1024
    # Compare exact complete settled checkpoint plus rendered cell/special pixels.
    settled=stable_pixels()
    if os.getenv('CANDY_RESTORE_CAPTURE'):
        page.locator('canvas').screenshot(path=os.environ['CANDY_RESTORE_CAPTURE']+'-before.png')
    boot(moved);canvas()
    restored=stable_pixels()
    assert last()==moved, (last(),moved)
    if os.getenv('CANDY_RESTORE_CAPTURE'):
        page.locator('canvas').screenshot(path=os.environ['CANDY_RESTORE_CAPTURE']+'-after.png')
    assert_same_pixels(settled,restored,'seed 42 gravity restore')
    send('HOST_PAUSE',2); old=last()
    pair=valid_swap(old['board'])
    if pair:
        page.touchscreen.tap(*coords(pair[0]));page.touchscreen.tap(*coords(pair[1]))
        page.wait_for_timeout(500)
        assert last()==old
    send('HOST_RESUME',3)
    assert page.evaluate("!document.body.inert")
    page.get_by_role('button',name='‹ Levels').tap()
    assert last()['screen']=='map'
    for w,h in [(320,480),(390,650),(720,350)]:
        page.set_viewport_size({'width':w,'height':h})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.get_by_role('button',name='Level 100',exact=True).tap()
        canvas()
        wait_js("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload.level===100 && msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload.board.length===49")
        assert last()['level']==100 and last()['moves']==17,last()
        box=page.locator('canvas').bounding_box();assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=w+1 and box['y']+box['height']<=h+1,box
        page.get_by_role('button',name='‹ Levels').tap()
    page.set_viewport_size({'width':360,'height':600})
    # Lower-row gravity regression: actual pointer swap clears lower row,
    # then every surviving sprite and newly refilled candy must render above
    # tile backgrounds, with all exact checkpoint fields unchanged on reload.
    gravity=dict(moved,screen='play',level=1,stars='0'*100,scores=[0]*100,
        board='0021120030011211313201322112003022303030221001201',
        remaining=[15],moves=26,score=0,revives=0)
    boot(gravity);canvas()
    page.touchscreen.tap(*coords(17));page.touchscreen.tap(*coords(24))
    wait_js("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload.moves===25")
    gravity_state=last();gravity_pixels=stable_pixels()
    boot(gravity_state);canvas()
    assert last()==gravity_state,'lower-row gravity checkpoint restore regression'
    assert_same_pixels(gravity_pixels,stable_pixels(),'lower-row gravity restore')
    # Construct a stable original level-one board with exactly one blue goal remaining.
    # 0 1 0 on top and 2 0 3 underneath yields a genuine blue match after tapping 1->8.
    board=''.join(str((r+c)%4) for r in range(7) for c in range(7))
    board=list(board);board[0:3]=['0','1','0'];board[7:10]=['2','0','3']
    fixture=dict(moved,screen='play',level=1,remaining=[1],board=''.join(board),moves=20,score=0)
    boot(fixture);canvas()
    page.touchscreen.tap(*coords(1));page.touchscreen.tap(*coords(8))
    wait_js("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload.screen==='won'")
    won=last();assert won['stars'][0]=='3' and won['scores'][0]>0,won
    assert page.get_by_role('dialog',name='Sweet victory').is_visible()
    boot(won);canvas()
    assert page.get_by_role('dialog',name='Sweet victory').is_visible()
    page.get_by_role('button',name='Next level →').tap()
    wait_js("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload.level===2")
    assert last()['stars'][0]=='3'
    # A lost board always offers free retry. Test rewards default to off, only host may enable them.
    lost=dict(moved,screen='lost',moves=0,revives=0)
    boot(lost);canvas()
    assert page.get_by_role('button',name='Try again').is_visible()
    assert page.get_by_role('button',name='Preview reward: +5 moves').count()==0
    boot(lost,True);canvas()
    reward=page.get_by_role('button',name='Preview reward: +5 moves')
    reward.tap();wait_js("msgs.at(-1).type==='TEST_REWARD_REQUEST'")
    send('HOST_TEST_REWARD',2,{'approved':False});reward.wait_for(state='visible',timeout=3000)
    assert last()['moves']==0
    reward.tap();wait_js("msgs.at(-1).type==='TEST_REWARD_REQUEST'")
    send('HOST_TEST_REWARD',3,{'approved':True})
    wait_js("msgs.filter(m=>m.type==='CHECKPOINT_SAVE').at(-1).payload.moves===5")
    revived=last();assert revived['revives']==1 and revived['board']==lost['board']
    boot(dict(revived,screen='lost',moves=0),True);canvas()
    assert page.get_by_role('button',name='Preview reward: +5 moves').count()==0
    assert page.get_by_role('button',name='Try again').is_visible()
    boot();assert page.locator('.level-node.completed').count()==0
    assert not errors,errors
    assert not requests,requests
    print('100 original levels, touch match, win & next-level, save/restore, pause, fresh profile, test-reward consent and cap, 3 viewport sizes, no network or page errors: PASS')
    browser.close()
