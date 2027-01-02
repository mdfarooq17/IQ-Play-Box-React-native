"""Real offline Android touches for recovered Traffic Escape only.

Uses the native-embedded HTML (no debug injection, no forged checkpoints).
Static first-level tap coordinates are derived from original deterministic
generation and projected into the real accessible canvas rectangle. The
independent fresh emulator creates fictional Sam and Alex profiles.
"""
from pathlib import Path
import importlib.util
import time
import re

spec=importlib.util.spec_from_file_location('candy_helpers',Path(__file__).with_name('candy-android-ui.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
find,shell,launch,switch=m.find,m.shell,m.launch,m.switch

def capture(name):
    m.capture('traffic-'+name)

def create_player(name):
    # Fresh local fictional profiles; tap the actual edit field, not its label.
    deadline=time.monotonic()+30
    field=None
    while time.monotonic()<deadline:
        for node in m.dump():
            if node.get('class')=='android.widget.EditText':
                field=tuple(map(int,re.findall(r'\d+',node.get('bounds',''))))
                break
        if field:break
        time.sleep(.5)
    assert field and len(field)==4,'Nickname edit field missing'
    l,t,r,b=field
    shell('input','tap',(l+r)//2,(t+b)//2)
    shell('input','text',name)
    time.sleep(1)
    if b'mInputShown=true' in shell('dumpsys','input_method'):
        shell('input','keyevent','4')
    find('6–8 years',tap=True)
    find('Start playing',tap=True)
    find('Home')

def wait_host_view(game_id,baseline,timeout=40):
    # Never run uiautomator against a cold, half-created WebView. This waits
    # only for the genuine QA handshake and load milestones; it does not read
    # board data or skip any subsequent real UI/gameplay assertion.
    tag='[IQPlayBox QA] '+game_id+' '
    deadline=time.monotonic()+timeout
    while time.monotonic()<deadline:
        log=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
        if log.count(tag+'failed:')>baseline.count(tag+'failed:'):
            capture('host-failed')
            raise AssertionError('Native game startup failure: '+game_id)
        if (log.count(tag+'bridge-ready ' )>baseline.count(tag+'bridge-ready ') and
            log.count(tag+'web-load-end ')>baseline.count(tag+'web-load-end ') and
            log.count(tag+'host-ack-active ')>baseline.count(tag+'host-ack-active ')):
            time.sleep(1.5)
            return
        time.sleep(.5)
    capture('host-ready-timeout')
    raise AssertionError('No fresh native load and bridge ready for '+game_id)

def wait_state_ack(state,baseline,timeout=10):
    tag='[IQPlayBox QA] traffic host-ack-'+state+' '
    deadline=time.monotonic()+timeout
    while time.monotonic()<deadline:
        log=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
        if log.count(tag)>baseline.count(tag):return
        time.sleep(.2)
    capture('pause-ack-timeout')
    raise AssertionError('Missing native lifecycle ACK: '+state)

def wait_search_field(predicate,description,attempts=8):
    for _ in range(attempts):
        for node in m.dump():
            if node.get('class')=='android.widget.EditText' and predicate(node):
                return node
        time.sleep(.5)
    capture('search-field-failure')
    raise AssertionError('Search field '+description)

def open_game(game,search):
    if any(n.get('content-desc')=='Close search' for n in m.dump()):
        find('Close search',tap=True)
    find('Search games',tap=True)
    # React Native autoFocus may complete after the cold route mount. Observe
    # and explicitly tap the actual text input, then verify focus and text.
    field=wait_search_field(lambda n:True,'did not appear')
    l,t,r,b=map(int,re.findall(r'\d+',field.get('bounds','')))
    shell('input','tap',(l+r)//2,(t+b)//2)
    wait_search_field(lambda n:n.get('focused')=='true','did not gain focus')
    shell('input','text',search)
    wait_search_field(lambda n:n.get('text')==search,'did not receive entered query')
    if b'mInputShown=true' in shell('dumpsys','input_method'):
        shell('input','keyevent','4')
    wait_search_field(lambda n:n.get('text')==search,'query was lost after keyboard close')
    find(game+' play free',tap=True)
    baseline=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
    find('Play free',tap=True)
    wait_host_view('traffic',baseline)
    find('Pause')

def leave_game():
    m.leave_candy()
    # Search may still be open after returning from the detail page.
    if any(n.get('content-desc')=='Close search' for n in m.dump()):
        find('Close search',tap=True)

def traffic_find(label,tap=False):
    # Real foreground WebView may initially omit every virtual child even
    # though screenshot and host ACK show active content. A single safe tap
    # on the static title region focuses the document, then require the exact
    # accessible label from a fresh hierarchy. Never tap a game control or
    # bypass an assertion; non-empty but wrong trees are not treated as stale.
    healed=False
    for attempt in range(8):
        nodes=m.dump()
        for node in nodes:
            if label in (node.get('text'),node.get('content-desc')):
                l,t,r,b=map(int,re.findall(r'\d+',node.get('bounds','')))
                if tap:shell('input','tap',(l+r)//2,(t+b)//2)
                return l,t,r,b
        if not healed:
            candidates=[]
            for n in nodes:
                if n.get('class')!='android.webkit.WebView':continue
                if 'Traffic Escape' not in (n.get('text'),n.get('content-desc')):continue
                children=list(n.iter('node'))[1:]
                if any(c.get('text') or c.get('content-desc') for c in children):continue
                bounds=tuple(map(int,re.findall(r'\d+',n.get('bounds',''))))
                if len(bounds)!=4:continue
                candidates.append(bounds)
            if len(candidates)==1:
                foreground=shell('dumpsys','activity','activities').decode(errors='replace')
                assert any(m.APP+'/.MainActivity' in line and ('topResumedActivity' in line or 'mResumedActivity' in line) for line in foreground.splitlines()),'Wrong app foreground'
                assert any(n.get('content-desc')=='‹ Exit' for n in nodes),'Missing actual native game host'
                assert any('Pause' in (n.get('text'),n.get('content-desc')) and n.get('enabled')=='true' for n in nodes),'Native game not active'
                l,t,r,b=candidates[0]
                assert r-l>100 and b-t>100
                capture('accessibility-focus-before')
                # Traffic home header tag or game header centre title: both
                # noninteractive, outside all canvas or button rectangles.
                shell('input','tap',round(l+(r-l)*.48),round(t+(b-t)*.035))
                healed=True
                print('Traffic: requested fresh virtual tree via actual non-control focus; expected',label)
        time.sleep(.7)
    capture('accessibility-label-missing')
    raise AssertionError('Exact Traffic accessible label still missing: '+label)

def assert_paused_hidden():
    for node in m.dump():
        for value in (node.get('text'),node.get('content-desc')):
            assert value not in ('Traffic puzzle board','4 cars left','5 cars left','Play level 1'),('Paused WebView still accessible',value)

COORDS=[(327,94),(216,378),(303,276),(239,402),(175,402)]
def board_signature():
    l,t,r,b=traffic_find('Traffic puzzle board')
    frame=m.framebuffer()
    return [[m.pixel(frame,round(l+(r-l)*(x+dx)/420),round(t+(b-t)*(y+dy)/520))
        for dx in (-4,-2,0,2,4) for dy in (-4,-2,0,2,4)] for x,y in COORDS]

def patch_distance(a,b):
    return sum(abs(v-w) for p,q in zip(a,b) for v,w in zip(p,q))

def verify_signature(expected):
    actual=board_signature()
    assert all(patch_distance(a,b)<=90 for a,b in zip(actual,expected)),('Traffic actual board car patches changed',[patch_distance(a,b) for a,b in zip(actual,expected)])
    return actual

def tap_board(name,x,y,w,h):
    l,t,r,b=traffic_find(name)
    assert r-l>50 and b-t>60,(name,l,t,r,b)
    # Canvas aspect ratios fixed; no browser zoom or stretching.
    assert abs((r-l)/(b-t)-w/h)<.04,(name,l,t,r,b)
    shell('input','tap',round(l+(r-l)*x/w),round(t+(b-t)*y/h))

def start_traffic():
    traffic_find('Play level 1',tap=True)

def run():
    shell('am','start','-W','-n',m.APP+'/.MainActivity')
    create_player('Sam')
    open_game('Traffic Escape','Traffic')
    start_traffic()
    traffic_find('5 cars left')
    fresh=board_signature();capture('sam-fresh')
    tap_board('Traffic puzzle board',327,94,420,520)
    traffic_find('4 cars left')
    time.sleep(.5)
    settled=board_signature()
    assert patch_distance(fresh[0],settled[0])>500,'No actual departed car visual'
    assert all(patch_distance(a,b)<=90 for a,b in zip(fresh[1:],settled[1:])), 'Unrelated car patches changed'
    capture('real-vehicle-exit')
    # Native overlay must block actual taps and retain existing checkpoint.
    l,t,r,b=traffic_find('Traffic puzzle board')
    baseline=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
    find('Pause',tap=True);find('Paused');wait_state_ack('paused',baseline);assert_paused_hidden()
    shell('input','tap',round(l+(r-l)*216/420),round(t+(b-t)*378/520))
    baseline=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
    find('Resume',tap=True);wait_state_ack('active',baseline);find('Pause')
    traffic_find('4 cars left');verify_signature(settled);capture('paused-resumed')
    leave_game()
    open_game('Traffic Escape','Traffic')
    traffic_find('4 cars left');verify_signature(settled);capture('sam-reentered')
    leave_game()
    launch()
    open_game('Traffic Escape','Traffic')
    traffic_find('4 cars left');verify_signature(settled);capture('sam-cold-restart')
    leave_game()
    find('Profile',tap=True);find('Log out',tap=True)
    find('Who’s playing?');find('+ Add player',tap=True)
    create_player('Alex')
    open_game('Traffic Escape','Traffic')
    start_traffic()
    traffic_find('5 cars left');verify_signature(fresh);capture('alex-fresh')
    leave_game()
    switch('Sam')
    open_game('Traffic Escape','Traffic')
    traffic_find('4 cars left');verify_signature(settled);capture('sam-isolated')
    leave_game()
    print('Traffic native actual cold launch, car departure, exact car patches, pause hidden/resume accessible, cold restore and two isolated profiles PASS')

if __name__=='__main__':
    run()
