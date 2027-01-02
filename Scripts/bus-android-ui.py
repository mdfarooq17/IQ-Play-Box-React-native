"""Real offline Android touches for recovered Bus Jam only.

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
    m.capture('bus-'+name)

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
    tag='[IQPlayBox QA] bus-jam host-ack-'+state+' '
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
    wait_host_view('bus-jam',baseline)
    find('Pause')

def leave_game():
    m.leave_candy()
    # Search may still be open after returning from the detail page.
    if any(n.get('content-desc')=='Close search' for n in m.dump()):
        find('Close search',tap=True)

def tap_board(name,x,y,w,h):
    l,t,r,b=find(name)
    assert r-l>50 and b-t>60,(name,l,t,r,b)
    # Canvas aspect ratios fixed; no browser zoom or stretching.
    assert abs((r-l)/(b-t)-w/h)<.04,(name,l,t,r,b)
    shell('input','tap',round(l+(r-l)*x/w),round(t+(b-t)*y/h))


def start_bus():
    find('PLAY LEVEL 1',tap=True)

def run():
    shell('am','start','-W','-n',m.APP+'/.MainActivity')
    create_player('Sam')
    open_game('Bus Jam: Color Escape','Bus')
    start_bus()
    find('0/30 riders')
    find('0/4 stands')
    capture('sam-fresh')
    tap_board('Bus parking board',352,413,480,690)
    find('6/30 riders',attempts=12)
    time.sleep(2)
    find('0/4 stands')
    capture('real-boarded-departed')
    l,t,r,b=find('Bus parking board')
    baseline=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
    find('Pause',tap=True);find('Paused');wait_state_ack('paused',baseline)
    shell('input','tap',round(l+(r-l)*128/480),round(t+(b-t)*413/690))
    baseline=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
    find('Resume',tap=True);wait_state_ack('active',baseline);find('Pause')
    find('6/30 riders');find('0/4 stands');capture('paused-resumed')
    leave_game()
    open_game('Bus Jam: Color Escape','Bus')
    find('6/30 riders');find('0/4 stands');capture('sam-reentered')
    leave_game()
    launch()
    open_game('Bus Jam: Color Escape','Bus')
    find('6/30 riders');find('0/4 stands');capture('sam-cold-restart')
    leave_game()
    find('Profile',tap=True);find('Log out',tap=True)
    find('Who’s playing?');find('+ Add player',tap=True)
    create_player('Alex')
    open_game('Bus Jam: Color Escape','Bus')
    start_bus()
    find('0/30 riders');find('0/4 stands');capture('alex-fresh')
    leave_game()
    switch('Sam')
    open_game('Bus Jam: Color Escape','Bus')
    find('6/30 riders');find('0/4 stands');capture('sam-isolated')
    leave_game()
    print('Bus native accessible launch, real boarding and departure, pause/resume, reentry/cold restore and two isolated profiles PASS')
if __name__=='__main__':
    run()
