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

def find(label, tap=True):
    for _ in range(6):
        time.sleep(1)
        shell('uiautomator','dump','/sdcard/ui.xml')
        tree = ET.fromstring(shell('cat','/sdcard/ui.xml'))
        for node in tree.iter('node'):
            if label == 'Nickname' and node.get('class') != 'android.widget.EditText':
                continue
            if label == 'Nickname' or label in (node.get('text'),node.get('content-desc')):
                if tap:
                    x,y,r,b = map(int,re.findall(r'\d+',node.get('bounds')))
                    shell('input','tap',(x+r)//2,(y+b)//2)
                return
    capture('failed')
    raise RuntimeError((label,[(n.get('text'),n.get('content-desc')) for n in tree.iter('node')]))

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
capture('home')
find('Glow Grid play free')
capture('details')
shell('input','keyevent','4')
find('Home',False)
find('Arrow Escape play free')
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
