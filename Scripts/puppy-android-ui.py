"""Actual offline Android UI touches for original Puppy Save V6.
No debug bridge or synthetic checkpoint; verify the wall stroke via framebuffer.
An original four- or five-second attempt is restarted only on cold re-entry, not serialized.
"""
from pathlib import Path
import importlib.util
import time
import re

spec=importlib.util.spec_from_file_location('bus_helpers',Path(__file__).with_name('bus-android-ui.py'))
b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
m=b.m
find,shell,launch,switch=m.find,m.shell,m.launch,m.switch
TITLE='Puppy Save'
LABEL='Drawing board. Draw one continuous line to protect the puppy. Use Hint to see a safe route.'

def capture(name):m.capture('puppy-'+name)
def log():return shell('logcat','-d','-s','ReactNativeJS').decode(errors='replace')
def ack(value,baseline,timeout=12):
    label='[IQPlayBox QA] puppy-rescue host-ack-'+value+' '
    until=time.monotonic()+timeout
    while time.monotonic()<until:
        if log().count(label)>baseline.count(label):return
        time.sleep(.2)
    capture('ack-timeout');raise AssertionError('Puppy lifecycle ACK '+value)

def open_game():
    if any(n.get('content-desc')=='Close search' for n in m.dump()):
        find('Close search',tap=True)
    find('Search games',tap=True)
    field=b.wait_search_field(lambda n:True,'did not appear')
    l,t,r,d=map(int,re.findall(r'\d+',field.get('bounds','')))
    shell('input','tap',(l+r)//2,(t+d)//2)
    b.wait_search_field(lambda n:n.get('focused')=='true','did not gain focus')
    shell('input','text','Puppy')
    b.wait_search_field(lambda n:n.get('text')=='Puppy','did not receive query')
    if b'mInputShown=true' in shell('dumpsys','input_method'):shell('input','keyevent','4')
    b.wait_search_field(lambda n:n.get('text')=='Puppy','query lost')
    find(TITLE+' play free',tap=True);baseline=log()
    find('Play free',tap=True);b.wait_host_view('puppy-rescue',baseline)
    find('Pause')

def board():
    l,t,r,d=find(LABEL)
    assert r-l>100 and abs((d-t)/(r-l)-448/360)<.04,(l,t,r,d)
    return l,t,r,d

def locate(box,x,y):
    l,t,r,d=box
    return round(l+(r-l)*x/360),round(t+(d-t)*y/448)

def line(box,a,c,duration=550):
    shell('input','swipe',*locate(box,*a),*locate(box,*c),duration)

def ink(frame,box,x,y):
    px,py=locate(box,x,y)
    count=0
    for xx in range(px-3,px+4):
        for yy in range(py-3,py+4):
            r,g,b=m.pixel(frame,xx,yy)
            if r<85 and g<85 and b>r+5: count+=1
    return count

def wall_stroke(box):
    # Android 35 input motionevent is real pointer down/move/up, not injected JS.
    # The path hits the left bank; continue laterally without lifting the finger.
    try:
        for kind,x,y in [('DOWN',60,180),('MOVE',60,250),('MOVE',120,201)]:
            shell('input','motionevent',kind,*locate(box,x,y))
            time.sleep(.15)
        frame=m.framebuffer()
        result=[ink(frame,box,60,195),ink(frame,box,60,230),ink(frame,box,105,202)]
        assert result[0]>0 and result[1]==0 and result[2]>0,('wall penetration or broken held stroke',result)
        capture('wall-drawn')
    finally:
        shell('input','motionevent','UP',*locate(box,120,201))
    # Restart immediately; wall test need not be a solution.
    find('Restart rescue',tap=True)

def assert_selected_level_two():
    find('Level 2','LEVEL 2');find('Hide');find('4s')
    find('Trace the dashed line in one stroke.')

def run():
    shell('am','start','-W','-n',m.APP+'/.MainActivity');b.create_player('Sam')
    open_game();find('Level 1: Honey Hollow',tap=True);find('4s')
    box=board();wall_stroke(box)
    box=board();line(box,(120,180),(140,180))
    find('Try again',attempts=15)
    # Loss reason detects genuine swarm gap, not simply a timer.
    find('A bee slipped through.','A bee slipped through',attempts=8);capture('gap-loss')
    find('Preview hint',tap=True);find('Test reward');find('Cancel',tap=True)
    find('Try again');find('Preview hint',tap=True);find('Test reward');find('Continue',tap=True)
    find('Hide');find('Trace the dashed line in one stroke.');capture('approved-preview')
    find('Restart rescue',tap=True)
    pause_button=find('Pause')
    box=board();line(box,(72,203),(275,203),750)
    # Safe horizontal roof is validated against original Matter solver, at
    # original 4 seconds. Immediately pause via observed native button bounds.
    before=log();l,t,r,d=pause_button;shell('input','tap',(l+r)//2,(t+d)//2)
    ack('paused',before);find('Paused');time.sleep(6);capture('paused')
    before=log();find('Resume',tap=True);ack('active',before)
    find('Puppy saved!',attempts=20)
    find('3 out of 3 stars');capture('sam-won')
    find('Next level',tap=True);find('Hint',tap=True);assert_selected_level_two()
    b.leave_game();open_game();assert_selected_level_two();capture('sam-restored')
    b.leave_game();launch();open_game();assert_selected_level_two();capture('sam-cold-restored')
    find('Level map',tap=True);find('★ 3 / 72');capture('sam-stars')
    b.leave_game();find('Profile',tap=True);find('Log out',tap=True);find('Who’s playing?');find('+ Add player',tap=True)
    b.create_player('Alex');open_game();find('★ 0 / 72');find('Level 1: Honey Hollow',tap=True)
    find('Hint');find('4s');capture('alex-fresh')
    b.leave_game();switch('Sam');open_game();find('★ 3 / 72');capture('sam-isolated')
    b.leave_game()
    print('Puppy native real wall-continuation pixels, swarm gap loss, test-dialog deny/approve, safe roof win, acknowledged pause, cold selected level/hint and stars, two profile isolation PASS')
if __name__=='__main__':run()
