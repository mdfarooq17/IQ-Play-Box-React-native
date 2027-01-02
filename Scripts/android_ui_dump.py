"""Fresh UI hierarchy observation with bounded retries for known emulator errors."""
import subprocess
import time
import xml.etree.ElementTree as ET

def fresh_nodes(shell,path):
    for attempt in range(3):
        # Never parse a previous successful hierarchy after a new failed dump.
        shell('rm','-f',path)
        try:
            result=shell('uiautomator','dump',path)
        except subprocess.TimeoutExpired:
            # Only retry an actual dump timeout while the emulator is alive.
            # If adb has disconnected or boot-complete is lost, propagate failure.
            if attempt==2 or shell('getprop','sys.boot_completed').strip()!=b'1':
                raise
        except subprocess.CalledProcessError as exc:
            if (exc.returncode!=137 and b'null root' not in (exc.output or b'').lower() and b'could not get idle state' not in (exc.output or b'').lower()) or attempt==2:
                raise
        else:
            if b'null root' not in result.lower() and b'could not get idle state' not in result.lower():
                # Absent or malformed fresh XML is a test failure, not a retry of assertions.
                raw=shell('cat',path)
                root=ET.fromstring(raw)
                nodes=list(root.iter('node'))
                if nodes:return nodes
                if attempt==2:raise AssertionError('Empty fresh UI hierarchy')
            elif attempt==2:
                raise AssertionError('UI hierarchy unavailable: '+result.decode(errors='replace'))
        time.sleep(attempt+1)
    raise AssertionError('UI hierarchy unavailable')
