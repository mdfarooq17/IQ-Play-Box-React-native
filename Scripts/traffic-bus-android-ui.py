"""Real offline Android touches for the recovered Traffic Escape and Bus Jam.

Uses the native-embedded HTML (no debug injection, no forged checkpoints).
Static first-level tap coordinates are derived from original deterministic
generation and projected into the real accessible canvas rectangle. The
preceding smoke tests create Sam and Alex.
"""
from pathlib import Path
import importlib.util
import time

spec=importlib.util.spec_from_file_location('candy_helpers',Path(__file__).with_name('candy-android-ui.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
find,shell,launch,switch=m.find,m.shell,m.launch,m.switch

def capture(name):
    m.capture('traffic-bus-'+name)

def open_game(game,search):
    find('Search games',tap=True)
    shell('input','text',search)
    time.sleep(.5)
    if b'mInputShown=true' in shell('dumpsys','input_method'):
        shell('input','keyevent','4')
    find(game+' play free',tap=True)
    find('Play free',tap=True)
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

def start_bus():
    find('PLAY LEVEL 1',tap=True)

def run():
    launch()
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
    switch('Alex')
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
    print('Traffic native car departure and Bus native boarding/departure, cold restore and two isolated profiles PASS')

if __name__=='__main__':
    run()
