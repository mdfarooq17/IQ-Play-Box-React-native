"""Real offline Android touches for recovered original Bubble Shooter only.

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
    m.capture('bubble-'+name)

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
    tag='[IQPlayBox QA] bubbles host-ack-'+state+' '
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
    wait_host_view('bubbles',baseline)
    find('Pause')

def leave_game():
    m.leave_candy()
    # Search may still be open after returning from the detail page.
    if any(n.get('content-desc')=='Close search' for n in m.dump()):
        find('Close search',tap=True)


import json
from statistics import median
LABEL='Bubble field. Tap to shoot or drag to aim. Shape and color identify matching bubbles. Keyboard: arrows aim, Enter fires.'
FIXTURE=json.loads((Path(__file__).resolve().parents[1]/'Games/bubbles/levels.json').read_text())[0]
# Each expected state is computed using the recovered original model fixture.
# Exact occupied lattice IDs and colors, not merely counts, are checked against
# the real framebuffer. Seven real bank shots include a detached cluster drop.
STATES=[
 (.05,24,27,0,'0010120220330420530600700830910a20b10c30d20e20f00g00i30j20k30l30m00n30o10p10q10u0'),
 (.37,23,28,0,'0010120220330420530600700830910a20b10c30d20e20f00g00i30j20k30l30m00n30o10p10q10u00r3'),
 (.34,22,22,105,'0010120220420530600700830910a20b10d20e20f00g00j20m00n30o10p10q10u0'),
 (.1,21,19,165,'0010120220420530600700830910a20b10d20e20f00g00j20m00n30u0'),
 (.39,20,17,210,'0120220420530600700830a20b10d20e20f00g00j20m00n30u0'),
 (.14,19,13,285,'0120220420530830a20b10d20e20j20m00n30u0'),
 (.14,18,7,390,'0120220530830a20b10j2'),
]
IDS=[i for i in range(99) if not(i//9%2 and i%9==8)]
INITIAL=dict(FIXTURE['cells'])
def decode(cells):
    return {int(cells[i:i+2],36):int(cells[i+2]) for i in range(0,len(cells),3)}
def board_bounds():
    l,t,r,b=find(LABEL)
    assert r-l>100 and abs((b-t)/(r-l)-1.18)<.03,(l,t,r,b)
    return l,t,r,b
def assert_hud(shots,left,score):
    find('Shots left: '+str(shots),str(shots),attempts=10)
    find('Bubbles left: '+str(left),str(left),attempts=10)
    find('Score: '+str(score),str(score),attempts=10)
def samples():
    l,t,r,b=board_bounds();w=r-l
    frame=m.framebuffer()
    # Sample inside right-side orb rim, outside the central shape. The
    # background is dark, while all four original level-1 colors are light.
    result={}
    for i in IDS:
        row,col=divmod(i,9)
        x=round(l+w*(.08+(col+(.5 if row%2 else 0))*.105+.035))
        y=round(t+w*(.061+row*.091))
        pts=[m.pixel(frame,x+dx,y+dy) for dx in [-2,0,2] for dy in [-2,0,2]]
        result[i]=tuple(round(median(p[k] for p in pts)) for k in range(3))
    return result
def distance(a,b):return sum(abs(x-y) for x,y in zip(a,b))
def reference(values):
    palette={c:tuple(round(median(values[i][k] for i,col in INITIAL.items() if col==c)) for k in range(3)) for c in range(4)}
    assert min(distance(a,b) for i,a in palette.items() for j,b in palette.items() if i!=j)>45,('original palette not distinguishable',palette)
    return palette
def verify_board(expected,palette,initial_samples=None):
    time.sleep(.65) # detached bubbles finish visual fall before comparing board
    values=samples()
    for i,rgb in values.items():
        if i in expected:
            c=min(palette,key=lambda k:distance(rgb,palette[k]))
            assert c==expected[i] and distance(rgb,palette[c])<=45,('bubble color differs',i,rgb,c,expected[i],palette)
        else:
            assert max(rgb)<100,('unexpected cell or unfinished flying particle',i,rgb)
    if initial_samples:
        for i in IDS:assert distance(values[i],initial_samples[i])<=14,('settled board pixel changed',i,values[i],initial_samples[i])
    return values
def aim_shot(x,drag=False):
    l,t,r,b=board_bounds();w=r-l;xx=round(l+w*x);yy=round(t+w*.91)
    if drag:
        shell('input','swipe',round(l+w*.5),round(t+w*.5),xx,yy,450)
    else:shell('input','tap',xx,yy)

def run():
    shell('am','start','-W','-n',m.APP+'/.MainActivity')
    create_player('Sam')
    open_game('Bubble Shooter','Bubble')
    find('Level 1',tap=True)
    find('LEVEL 1 / 8')
    assert_hud(25,26,0)
    fresh=samples();palette=reference(fresh);verify_board(INITIAL,palette);capture('sam-fresh')
    for i,(x,shots,left,score,encoded) in enumerate(STATES):
        aim_shot(x,drag=i==0)
        time.sleep(1.4)
        assert_hud(shots,left,score)
        verify_board(decode(encoded),palette)
        if i in (0,2,6):capture(['first-bank-shot','cluster-seven-popped','detached-cluster-drop'][(0,2,6).index(i)])
    settled=verify_board(decode(STATES[-1][-1]),palette)
    l,t,r,b=board_bounds()
    baseline=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
    find('Pause',tap=True);find('Paused');wait_state_ack('paused',baseline)
    shell('input','tap',round(l+(r-l)*.01),round(t+(r-l)*.91))
    baseline=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
    find('Resume',tap=True);wait_state_ack('active',baseline);find('Pause')
    assert_hud(18,7,390);verify_board(decode(STATES[-1][-1]),palette,settled);capture('paused-resumed')
    leave_game()
    open_game('Bubble Shooter','Bubble')
    assert_hud(18,7,390);verify_board(decode(STATES[-1][-1]),palette,settled);capture('sam-reentered')
    leave_game();launch()
    open_game('Bubble Shooter','Bubble')
    assert_hud(18,7,390);verify_board(decode(STATES[-1][-1]),palette,settled);capture('sam-cold-restart')
    leave_game()
    find('Profile',tap=True);find('Log out',tap=True)
    find('Who’s playing?');find('+ Add player',tap=True)
    create_player('Alex')
    open_game('Bubble Shooter','Bubble')
    find('Level 1',tap=True)
    assert_hud(25,26,0);verify_board(INITIAL,palette,fresh);capture('alex-fresh')
    leave_game();switch('Sam')
    open_game('Bubble Shooter','Bubble')
    assert_hud(18,7,390);verify_board(decode(STATES[-1][-1]),palette,settled);capture('sam-isolated')
    leave_game()
    print('Bubble native actual aim drag, bank shots, cluster and detached drop, exact framebuffer board and HUD, pause, reentry/cold restore, two isolated profiles PASS')
if __name__=='__main__':
    run()
