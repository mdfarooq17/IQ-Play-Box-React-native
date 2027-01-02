"""Offline smoke test on a fresh CI emulator with a fictional local player."""
import re
import subprocess
import struct
import time
import xml.etree.ElementTree as ET
from pathlib import Path

screens = Path('screens')
screens.mkdir(exist_ok=True)

def shell(*args):
    return subprocess.check_output(['adb','shell',*map(str,args)],timeout=30)

def capture(name):
    time.sleep(1)
    (screens/(name+'.png')).write_bytes(subprocess.check_output(['adb','exec-out','screencap','-p']))

def board_pixel():
    # Native accessibility temporarily omits WebView descendants after a
    # pause/resume. Verify the actual rendered first arrow and a real touch
    # by sampling the offline emulator framebuffer at its observed position.
    raw = subprocess.check_output(['adb','exec-out','screencap'])
    w,h,fmt = struct.unpack_from('<III',raw)
    assert fmt in (1,2,5), ('unsupported screenshot format',fmt)
    offset = len(raw)-w*h*4
    assert offset in (12,16), ('invalid framebuffer length',offset)
    x,y=int(w*.43),int(h*.364)
    rgb=tuple(raw[offset+4*(y*w+x):offset+4*(y*w+x)+3])
    if fmt==5: rgb=rgb[::-1]
    return x,y,rgb

def dump():
    shell('uiautomator','dump','/sdcard/ui.xml')
    return list(ET.fromstring(shell('cat','/sdcard/ui.xml')).iter('node'))

def absent(label):
    for node in dump():
        assert label not in (node.get('text'),node.get('content-desc')), ('unexpected visible entry',label)

def find(label, tap=True, hold=False):
    for _ in range(6):
        time.sleep(1)
        tree = dump()
        for node in tree:
            if label == 'Nickname' and node.get('class') != 'android.widget.EditText':
                continue
            if label == 'Nickname' or label in (node.get('text'),node.get('content-desc')):
                if tap:
                    x,y,r,b = map(int,re.findall(r'\d+',node.get('bounds')))
                    cx,cy=(x+r)//2,(y+b)//2
                    if hold: shell('input','swipe',cx,cy,cx,cy,750)
                    else: shell('input','tap',cx,cy)
                return node.get('bounds')
    capture('failed')
    raise RuntimeError((label,[(n.get('text'),n.get('content-desc')) for n in tree]))

shell('am','start','-W','-n','com.skyfartechdigital.iqplaybox/.MainActivity')
time.sleep(4)
capture('create')
find('Nickname')
shell('input','text','Sam')
time.sleep(1)
if b'mInputShown=true' in shell('dumpsys','input_method'):
    shell('input','keyevent','4')
find('6–8 years')
find('Start playing')
find('Home',False)
find('15 games',False)
absent('Favorites')
absent('Glow Grid play free')
capture('home')
find('Search games')
capture('search-icons')
find('Close search')
find('Arrow Escape play free',hold=True)
find('Add to favorites')
find('Remove from favorites',False)
capture('game-details-sheet')
find('Close')
find('Favorites',False)
capture('favorite-added')
find('Arrow Escape play free',hold=True)
find('Remove from favorites')
find('Add to favorites',False)
find('Close')
absent('Favorites')
find('Arrow Escape play free')
capture('details')
find('Play free')
find('Continue')
find('LEVEL 1',False)
capture('arrow-escape')
find('Pause')
find('Paused',False)
capture('paused')
find('Resume')
find('Pause',False)
capture('resumed')
x,y,rgb=board_pixel()
assert all(abs(a-b)<8 for a,b in zip(rgb,(130,88,223))), ('arrow not rendered after resume',rgb)
shell('input','tap',x,y)
time.sleep(2)
_,_,rgb=board_pixel()
assert min(rgb)>235, ('arrow did not clear after resumed touch',rgb)
capture('arrow-touch')
find('‹ Exit')
find('Play free',False)
shell('input','keyevent','4')
find('Home',False)
# Separate Arrowbud 3D card. WebView geometry must be truly rendered; merely
# reaching the HTML header is insufficient.
def open_arrowbud():
    find('Arrowbud 3D play free')
    find('Play free')
    find('Pause',False)
def web_bounds():
    boxes=[list(map(int,re.findall(r'\d+',n.get('bounds')))) for n in dump()
           if n.get('class')=='android.webkit.WebView']
    assert boxes, 'missing live WebView bounds'
    return max(boxes,key=lambda b:(b[2]-b[0])*(b[3]-b[1]))
def scene_signature(bounds):
    raw=subprocess.check_output(['adb','exec-out','screencap'])
    w,h,fmt=struct.unpack_from('<III',raw)
    offset=len(raw)-w*h*4
    assert fmt in (1,2,5) and offset in (12,16), 'unsupported screen format'
    x,y,r,b=bounds
    pixels=[]
    for iy in range(48):
        for ix in range(48):
            px=int(x+(r-x)*(.18+.64*ix/47));py=int(y+(b-y)*(.25+.5*iy/47))
            k=offset+4*(py*w+px)
            rgb=tuple(raw[k:k+3]);pixels.append(rgb[::-1] if fmt==5 else rgb)
    return pixels
def shape_visible(signature):
    # Saturated coloured arrow mesh pixels in the game scene centre, not chrome.
    return sum(max(p)-min(p)>65 and max(p)>100 for p in signature)
def scene_difference(before,after):
    return sum(sum(abs(x-y) for x,y in zip(a,b))>60 for a,b in zip(before,after))

open_arrowbud()
find('Start Arrowbud')
find('➤ 10 left',False)
bounds=web_bounds()
before=scene_signature(bounds)
assert shape_visible(before)>25, ('3D geometry not visible',shape_visible(before))
capture('arrowbud-level1')
# Camera and original level 1 fixture: projection of clear arrow #4, cell 1
# in the initial quaternion. WebView dimensions are used (not a fixed screen).
import math
wx,wy,wr,wb=bounds
ww,wh=wr-wx,wb-wy
px,py,pz=-.7893267703137022,.3875715023630163,.8900414708346729
aspect=ww/wh;z=max(6.8,5.2/aspect)
f=1/math.tan(math.radians(20))
tapx=round(wx+ww/2*(1+px*f/(aspect*(z-pz))))
tapy=round(wy+wh/2*(1-py*f/(z-pz)))
shell('input','tap',tapx,tapy)
find('➤ 9 left',False)
time.sleep(2)
capture('arrowbud-cleared')
before=scene_signature(bounds)
cx,cy=(wx+wr)//2,(wy+wb)//2
shell('input','swipe',cx,cy,cx+int(ww*.22),cy,550)
time.sleep(1)
rotated=scene_signature(bounds)
assert scene_difference(before,rotated)>60,('3D drag did not rotate geometry',scene_difference(before,rotated))
capture('arrowbud-rotated')
find('Pause');find('Paused',False)
find('Resume');find('Pause',False)
time.sleep(1)
assert shape_visible(scene_signature(bounds))>25, '3D scene missing on resume'
capture('arrowbud-resumed')
find('‹ Exit');find('Play free',False)
# Re-enter through the actual native detail page; restored board and camera
# must match the previous player rather than starting from a new game.
find('Play free')
find('➤ 9 left',False)
bounds=web_bounds()
restored_scene=scene_signature(bounds)
assert shape_visible(restored_scene)>25
assert scene_difference(rotated,restored_scene)<80,('3D camera did not restore',scene_difference(rotated,restored_scene))
capture('arrowbud-restored')
find('‹ Exit');find('Play free',False);shell('input','keyevent','4');find('Home',False)
# Reflow at narrower phone and tablet logical viewports, then restore the
# emulator defaults for the established shell smoke tests.
for size,density,label in [('720x1280','360','small-phone'),('1080x1920','240','tablet')]:
    shell('wm','size',size);shell('wm','density',density)
    time.sleep(3)
    find('15 games',False)
    _,_,_,heading_bottom=map(int,re.findall(r'\d+',find('All games',False)))
    _,dock_top,_,_=map(int,re.findall(r'\d+',find('Home',False)))
    assert heading_bottom < dock_top, ('catalog heading not above navigation',label,heading_bottom,dock_top)
    candidates=[]
    for node in dump():
        if node.get('content-desc')=='Memory Match preview':
            _,top,_,bottom=map(int,re.findall(r'\d+',node.get('bounds')))
            if heading_bottom <= top < dock_top and bottom>top: candidates.append((top,bottom))
    assert candidates, ('catalog card not visible above navigation',label)
    absent('Favorites');absent('Glow Grid play free')
    capture('catalog-'+label)
    find('Brain')
    find('Arrow Escape play free',False)
    capture('category-selected-'+label)
    find('All')
shell('wm','size','reset');shell('wm','density','reset');time.sleep(3)
shell('input','swipe',500,1650,500,360,480)
capture('catalog')
find('Activities')
capture('activities')
find('Start skills check')
capture('question')
find('Profile')
capture('profile')
find('Log out')
find('Who’s playing?',False)
capture('picker')

# Real device profile separation: another player has no Arrowbud checkpoint.
find('+ Add player')
find('Nickname');shell('input','text','Alex');time.sleep(1)
if b'mInputShown=true' in shell('dumpsys','input_method'): shell('input','keyevent','4')
find('6–8 years');find('Start playing');find('Home',False)
open_arrowbud();find('Start Arrowbud',False)
capture('arrowbud-new-player')
find('‹ Exit');find('Play free',False);shell('input','keyevent','4');find('Profile');find('Log out')
find('Sam');find('Home',False)
open_arrowbud();find('➤ 9 left',False)
capture('arrowbud-original-player')
