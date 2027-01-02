"""Real offline Android touches for the recovered Traffic Escape and Bus Jam.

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
    m.capture('traffic-bus-'+name)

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

def open_game(game,search):
    find('Search games',tap=True)
    shell('input','text',search)
    time.sleep(.5)
    if b'mInputShown=true' in shell('dumpsys','input_method'):
        shell('input','keyevent','4')
    find(game+' play free',tap=True)
    baseline=shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
    find('Play free',tap=True)
    wait_host_view('traffic' if search=='Traffic' else 'bus-jam',baseline)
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

def start_traffic():
    find('Play level 1',tap=True)

inaccessible_home=[]
def start_bus():
    try:
        find('PLAY LEVEL 1',tap=True)
    except AssertionError:
        # Diagnostic only: when Android accessibility omits the visible home
        # controls, locate the actual wide gold Play button in the framebuffer.
        # The smaller gold level tile cannot meet this width threshold.
        frame=m.framebuffer();_,w,h,_=frame
        bands=[]
        for y in range(int(h*.29),int(h*.63),4):
            xs=[x for x in range(int(w*.22),int(w*.78),4)
                if sum(abs(a-b) for a,b in zip(m.pixel(frame,x,y),(255,203,54)))<30]
            if len(xs)*4>w*.22:bands.append((y,xs[0],xs[-1]))
        assert bands,'Accessible Bus Play missing and no visible gold Play button'
        y=(bands[0][0]+bands[-1][0])//2
        x=w//2
        capture('bus-home-inaccessible-visible')
        shell('input','tap',x,y)
        inaccessible_home.append('Bus Play button omitted from accessibility')


def run():
    shell('am','start','-W','-n',m.APP+'/.MainActivity')
    create_player('Sam')
    open_game('Traffic Escape','Traffic')
    start_traffic()
    find('5 cars left')
    capture('traffic-fresh')
    tap_board('Traffic puzzle board',327,94,420,520)
    find('4 cars left')
    time.sleep(.5)
    capture('traffic-real-exit')
    leave_game()
    open_game('Traffic Escape','Traffic')
    find('4 cars left')
    leave_game()
    open_game('Bus Jam: Color Escape','Bus')
    start_bus()
    find('0/30 riders')
    capture('bus-fresh')
    tap_board('Bus parking board',352,413,480,690)
    find('6/30 riders',attempts=12)
    time.sleep(2)
    find('0/4 stands')
    capture('bus-boarded-departed')
    leave_game()
    launch()
    open_game('Bus Jam: Color Escape','Bus')
    find('6/30 riders')
    find('0/4 stands')
    capture('bus-restored')
    leave_game()
    find('Profile',tap=True);find('Log out',tap=True)
    find('Who’s playing?');find('+ Add player',tap=True)
    create_player('Alex')
    open_game('Traffic Escape','Traffic')
    start_traffic()
    find('5 cars left')
    leave_game()
    open_game('Bus Jam: Color Escape','Bus')
    start_bus()
    find('0/30 riders')
    capture('alex-fresh')
    leave_game()
    switch('Sam')
    open_game('Traffic Escape','Traffic')
    find('4 cars left')
    leave_game()
    open_game('Bus Jam: Color Escape','Bus')
    find('6/30 riders')
    capture('sam-isolated')
    leave_game()
    assert not inaccessible_home,('Functional UI still inaccessible',inaccessible_home)
    print('Traffic native car departure and Bus native boarding/departure, cold restore and two isolated profiles PASS')

if __name__=='__main__':
    run()
