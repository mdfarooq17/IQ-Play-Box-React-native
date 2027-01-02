"""Actual Candy Pop touch/save/profile test on the offline Android CI emulator.

No game debug injection or synthetic save is used. Board positions and a legal
swap are inferred from original candy colors in the real rendered framebuffer.
The preceding android-ui.py creates Sam and Alex as fictional local profiles.
"""
import re
import subprocess
import struct
import time
import xml.etree.ElementTree as ET
from pathlib import Path

SCREENS=Path('screens')
SCREENS.mkdir(exist_ok=True)
APP='com.skyfartechdigital.iqplaybox'
def shell(*args):
    return subprocess.check_output(['adb','shell',*map(str,args)],timeout=30)
def dump():
    shell('uiautomator','dump','/sdcard/candy-ui.xml')
    return list(ET.fromstring(shell('cat','/sdcard/candy-ui.xml')).iter('node'))
def capture(name):
    (SCREENS/('candy-'+name+'.png')).write_bytes(subprocess.check_output(['adb','exec-out','screencap','-p']))
def find(*labels,tap=False,attempts=7):
    for _ in range(attempts):
        time.sleep(.7)
        tree=dump()
        for node in tree:
            text=node.get('text','')
            desc=node.get('content-desc','')
            if any(label in (text,desc) for label in labels):
                bounds=tuple(map(int,re.findall(r'\d+',node.get('bounds'))))
                if tap:
                    x,y,r,b=bounds
                    shell('input','tap',(x+r)//2,(y+b)//2)
                return bounds
    capture('failed')
    raise AssertionError((labels,[(n.get('text'),n.get('content-desc')) for n in tree]))
def assert_moves(moves):
    return find(str(moves),'Moves left: '+str(moves),attempts=8)
def web_bounds():
    boxes=[tuple(map(int,re.findall(r'\d+',n.get('bounds')))) for n in dump()
           if n.get('class')=='android.webkit.WebView']
    assert boxes,'missing native WebView'
    return max(boxes,key=lambda b:(b[2]-b[0])*(b[3]-b[1]))
def framebuffer():
    raw=subprocess.check_output(['adb','exec-out','screencap'])
    w,h,fmt=struct.unpack_from('<III',raw)
    offset=len(raw)-w*h*4
    assert fmt in (1,2,5) and offset in (12,16),'unsupported screen format'
    return memoryview(raw)[offset:],w,h,fmt
PALETTE=((14,165,233),(34,197,94),(249,115,22),(168,85,247))
def color(rgb):
    d=[abs(rgb[0]-r)+abs(rgb[1]-g)+abs(rgb[2]-b) for r,g,b in PALETTE]
    i=min(range(len(d)),key=d.__getitem__)
    return i if d[i]<=30 else -1
def pixel(frame,x,y):
    data,w,h,fmt=frame
    if not (0<=x<w and 0<=y<h):return (0,0,0)
    i=4*(y*w+x)
    return (data[i+2],data[i+1],data[i]) if fmt==5 else (data[i],data[i+1],data[i+2])

def axis_groups(hist):
    """Locate seven dense grid bands, rejecting accidental HUD pixels."""
    groups=[]; active=[]
    for x,count in sorted(hist.items()):
        if count<3:continue
        if active and x-active[-1]>8:
            groups.append(active);active=[]
        active.append(x)
    if active:groups.append(active)
    groups=[g for g in groups if len(g)>=4]
    # The seven candy rows/columns are wide, equally spaced and dominate the board.
    if len(groups)>7:
        groups=sorted(sorted(groups,key=len,reverse=True)[:7],key=lambda g:g[0])
    assert len(groups)==7,('candy-axis bands',[(g[0],g[-1]) for g in groups])
    centers=[round((g[0]+g[-1])/2) for g in groups]
    spacing=[b-a for a,b in zip(centers,centers[1:])]
    median=sorted(spacing)[len(spacing)//2]
    assert min(spacing)>.70*median and max(spacing)<1.30*median,('not a regular 7x7 board',centers)
    return centers,median

def locate(frame,bounds):
    x,y,r,b=bounds
    # Existing native header is outside the WebView. Exclude the WebView's
    # upper HUD and bottom tip; Candy Pop's square board is centered below its HUD.
    top=int(y+(b-y)*.22);bottom=int(y+(b-y)*.94)
    hist_x={};hist_y={}
    for yy in range(top,bottom,4):
        for xx in range(x,r,4):
            if color(pixel(frame,xx,yy))>=0:
                hist_x[xx]=hist_x.get(xx,0)+1;hist_y[yy]=hist_y.get(yy,0)+1
    xs,dx=axis_groups(hist_x);ys,dy=axis_groups(hist_y)
    assert .85<=dx/dy<=1.15,('board aspect',dx,dy)
    return xs,ys,min(dx,dy)

def read_colors(frame,geometry):
    xs,ys,spacing=geometry
    radius=max(4,int(spacing*.18))
    values=[]
    for y in ys:
        for x in xs:
            counts=[0,0,0,0]
            for yy in range(y-radius,y+radius+1,max(1,radius//5)):
                for xx in range(x-radius,x+radius+1,max(1,radius//5)):
                    c=color(pixel(frame,xx,yy))
                    if c>=0:counts[c]+=1
            values.append(max(range(4),key=counts.__getitem__) if max(counts)>0 else -1)
    return values
def legal_swap(board):
    def matches(c):
        return any(c[i]>=0 and (i%7<=4 and c[i]==c[i+1]==c[i+2] or
                   i//7<=4 and c[i]==c[i+7]==c[i+14]) for i in range(49))
    assert not matches(board),'starting board already matched'
    for i in range(49):
        for j in (i+1,i+7):
            if j>=49 or j==i+1 and i%7==6 or min(board[i],board[j])<0:continue
            swapped=board[:];swapped[i],swapped[j]=swapped[j],swapped[i]
            if matches(swapped):return i,j
    raise AssertionError('No legal initial Candy Pop swap')

def signature(frame,geometry):
    # Compare real rendered candy surfaces, not a fabricated checkpoint.
    xs,ys,spacing=geometry
    step=max(2,spacing//12)
    return [pixel(frame,x+dx*step,y+dy*step) for y in ys for x in xs for dy in range(-2,3) for dx in range(-2,3)]
def difference(a,b):
    return sum(sum(abs(x-y) for x,y in zip(p,q))>35 for p,q in zip(a,b))

def open_candy():
    find('Candy Pop play free',tap=True)
    find('Play free',tap=True)
    find('Pause')
def leave_candy():
    find('‹ Exit','Exit',tap=True)
    find('Play free')
    shell('input','keyevent','4')
    find('Home')
def launch():
    shell('am','force-stop',APP)
    shell('am','start','-W','-n',APP+'/.MainActivity')
    find('Home')
def switch(name):
    find('Profile',tap=True)
    find('Log out',tap=True)
    find('Who’s playing?')
    find(name,tap=True)
    find('Home')

def run():
    launch()
    open_candy()
    find('Sweet adventure!')
    capture('fresh-sam-map')
    find('Level 1',tap=True)
    assert_moves(26)
    time.sleep(1)
    frame=framebuffer();bounds=web_bounds();geo=locate(frame,bounds)
    initial=read_colors(frame,geo)
    assert -1 not in initial and len(set(initial))>=3,('canvas not correctly rendered',initial)
    a,b=legal_swap(initial)
    xs,ys,_=geo
    shell('input','swipe',xs[a%7],ys[a//7],xs[b%7],ys[b//7],250)
    assert_moves(25)
    time.sleep(1.5)
    frame=framebuffer()
    played=read_colors(frame,geo)
    assert played!=initial,('touch did not change board',played)
    saved=signature(frame,geo)
    capture('touch-match')
    find('Pause',tap=True);find('Paused')
    # Touch while the overlay is visible and make certain the board did not move.
    shell('input','tap',xs[3],ys[3])
    find('Resume',tap=True);find('Pause')
    time.sleep(1)
    assert difference(saved,signature(framebuffer(),geo))<=40,'board changed while paused'
    capture('paused-resumed')
    leave_candy()
    open_candy();assert_moves(25);time.sleep(1)
    assert difference(saved,signature(framebuffer(),geo))<=40,'re-entry did not restore the exact board'
    capture('restored-sam')
    launch();open_candy();assert_moves(25);time.sleep(1)
    assert difference(saved,signature(framebuffer(),geo))<=40,'cold restart did not restore board'
    capture('cold-restart')
    leave_candy()
    switch('Alex')
    open_candy();find('Sweet adventure!');capture('alex-fresh')
    find('Level 2',tap=True);assert_moves(26);capture('alex-level2')
    leave_candy();switch('Sam')
    open_candy();assert_moves(25);time.sleep(1)
    assert difference(saved,signature(framebuffer(),geo))<=40,'Alex state contaminated Sam'
    capture('sam-isolated')
    print('Candy Pop native touch, pause/resume, same board after re-entry and cold restart, two isolated profiles PASS')

if __name__=='__main__':
    run()
