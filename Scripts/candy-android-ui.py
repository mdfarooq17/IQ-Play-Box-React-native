"""Actual Candy Pop touch/save/profile test on the offline Android CI emulator.

No game debug injection or synthetic save is used. Board positions and a legal
swap are inferred from original candy colors in the real rendered framebuffer.
The preceding android-ui.py creates Sam and Alex as fictional local profiles.
"""
import re
import subprocess
import struct
import time
from android_ui_dump import fresh_nodes
from pathlib import Path

SCREENS=Path('screens')
SCREENS.mkdir(exist_ok=True)
APP='com.skyfartechdigital.iqplaybox'
def shell(*args):
    return subprocess.check_output(['adb','shell',*map(str,args)],timeout=30,stderr=subprocess.STDOUT)
def dump():
    return fresh_nodes(shell,'/sdcard/candy-ui.xml')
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
def read_types(frame,geometry):
    """Visual color and special identity for every cell, including stripe direction.

    A color-bomb has a dark chocolate surface and colored dots rather than a
    normal base color; the browser test separately verifies its underlying
    logical color through the exact full SDK checkpoint.
    """
    xs,ys,spacing=geometry
    step=max(1,int(spacing*.32/5))
    kinds=[]
    for y in ys:
        for x in xs:
            counts=[0]*4
            brown=0
            white_rows=[0]*11
            white_cols=[0]*11
            for iy in range(11):
                for ix in range(11):
                    rgb=pixel(frame,x+(ix-5)*step,y+(iy-5)*step)
                    if abs(ix-5)<=3 and abs(iy-5)<=3:
                        c=color(rgb)
                        if c>=0:counts[c]+=1
                    if any(sum(abs(a-b) for a,b in zip(rgb,brown_rgb))<=30 for brown_rgb in ((39,23,16),(82,49,36))):
                        brown+=1
                    if min(rgb)>220 and max(rgb)-min(rgb)<25:
                        white_rows[iy]+=1
                        white_cols[ix]+=1
            if brown>=8:
                kinds.append(('bomb',))
            elif max(counts)>=3:
                row,col=max(white_rows),max(white_cols)
                stripe='h' if row>=5 and row>col+1 else 'v' if col>=5 and col>row+1 else 'normal'
                kinds.append((max(range(4),key=counts.__getitem__),stripe))
            else:
                raise AssertionError(('Invisible/unclassified candy',x,y,counts,brown))
    return kinds

def stable_observation(name):
    """Fresh geometry and 3 consecutive matching complete rendered boards.
    No waiting for an expected value. Failure captures the actual current frame.
    """
    deadline=time.monotonic()+20
    previous=None
    consecutive=0
    bounds=web_bounds()
    last_error=None
    while time.monotonic()<deadline:
        frame=framebuffer()
        try:
            geometry=locate(frame,bounds)
            kinds=read_types(frame,geometry)
            sig=signature(frame,geometry)
        except AssertionError as exc:
            previous=None;consecutive=0;last_error=exc
            time.sleep(.4);continue
        if previous and kinds==previous[0] and difference(sig,previous[1])<=4:
            consecutive+=1
            if consecutive>=2:
                capture(name)
                return geometry,kinds,sig
        else:consecutive=0
        previous=(kinds,sig)
        time.sleep(.4)
    capture(name+'-unsettled')
    raise AssertionError(('No fully visible stable candy board',last_error))

def same_board(expected,observed,reason):
    _,kinds,sig=expected
    _,actual_kinds,actual_sig=observed
    # Retain original framebuffer tolerance, plus exact visible color & type.
    assert actual_kinds==kinds,(reason,'color/type',kinds,actual_kinds)
    assert difference(sig,actual_sig)<=40,(reason,'rendered cell pixels',difference(sig,actual_sig))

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
    geo,kinds,_=stable_observation('fresh-sam-level1')
    initial=[item[0] for item in kinds]
    assert all(isinstance(c,int) for c in initial) and len(set(initial))>=3,('canvas not correctly rendered',initial)
    a,b=legal_swap(initial)
    xs,ys,_=geo
    shell('input','swipe',xs[a%7],ys[a//7],xs[b%7],ys[b//7],250)
    assert_moves(25)
    saved=stable_observation('touch-match')
    assert [item[0] for item in saved[1]]!=initial,('touch did not change board',saved[1])
    find('Pause',tap=True);find('Paused')
    # Touch while the overlay is visible and make certain the board did not move.
    shell('input','tap',xs[3],ys[3])
    find('Resume',tap=True);find('Pause')
    same_board(saved,stable_observation('paused-resumed'),'board changed while paused')
    leave_candy()
    open_candy();assert_moves(25)
    same_board(saved,stable_observation('restored-sam'),'re-entry did not restore the exact board')
    launch();open_candy();assert_moves(25)
    same_board(saved,stable_observation('cold-restart'),'cold restart did not restore board')
    leave_candy()
    switch('Alex')
    open_candy();find('Sweet adventure!');capture('alex-fresh')
    find('Level 2',tap=True);assert_moves(26);capture('alex-level2')
    leave_candy();switch('Sam')
    open_candy();assert_moves(25)
    same_board(saved,stable_observation('sam-isolated'),'Alex state contaminated Sam')
    print('Candy Pop native touch, pause/resume, same board after re-entry and cold restart, two isolated profiles PASS')

if __name__=='__main__':
    run()
