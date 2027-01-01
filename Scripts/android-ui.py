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
find('14 games',False)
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
# Reflow at narrower phone and tablet logical viewports, then restore the
# emulator defaults for the established shell smoke tests.
for size,density,label in [('720x1280','360','small-phone'),('1080x1920','240','tablet')]:
    shell('wm','size',size);shell('wm','density',density)
    time.sleep(3)
    find('14 games',False)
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
