"""Stabilize the disposable CI emulator before app assertions.

An observed *Pixel Launcher* system ANR can cover the correctly launched test
app even though IQ Play Box itself is responsive. Recover only that exact
external process once; an IQ Play Box ANR, disconnected emulator or missing
onboarding field is still a hard test failure.
"""
import subprocess
import time
from pathlib import Path
from android_ui_dump import fresh_nodes

APP='com.skyfartechdigital.iqplaybox'
LAUNCHER='com.google.android.apps.nexuslauncher'

def shell(*args):
    return subprocess.check_output(['adb','shell',*map(str,args)],timeout=30,stderr=subprocess.STDOUT)

def start():
    shell('am','start','-W','-n',APP+'/.MainActivity')

def focus_app():
    state=shell('dumpsys','activity','activities').decode(errors='replace')
    return any(APP+'/.MainActivity' in line for line in state.splitlines() if 'topResumedActivity=' in line or 'mResumedActivity:' in line)

def run():
    deadline=time.monotonic()+60
    recovered=False
    start()
    time.sleep(4)
    while time.monotonic()<deadline:
        nodes=fresh_nodes(shell,'/sdcard/bootstrap-ui.xml')
        texts=[n.get('text','') for n in nodes]
        others=[t for t in texts if "isn't responding" in t and t!="Pixel Launcher isn't responding"]
        assert not others,('Unexpected application ANR',others)
        if "Pixel Launcher isn't responding" in texts:
            assert not recovered,'Pixel Launcher ANR repeated after one recovery'
            recovered=True
            Path('screens/pixel-launcher-anr.png').write_bytes(subprocess.check_output(['adb','exec-out','screencap','-p'],timeout=15))
            shell('am','force-stop',LAUNCHER)
            start()
            time.sleep(4)
            continue
        if focus_app() and any(n.get('class')=='android.widget.EditText' for n in nodes):
            print('Fresh emulator foreground and nickname field verified; launcher recovery:',recovered)
            return
        time.sleep(1)
    raise AssertionError('Fresh IQ Play Box onboarding did not become accessible')

if __name__=='__main__':run()
