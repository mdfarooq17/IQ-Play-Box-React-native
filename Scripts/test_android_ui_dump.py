import subprocess
import xml.etree.ElementTree as ET
import android_test_bootstrap as bootstrap
from unittest import TestCase,main,mock
from android_ui_dump import fresh_nodes

class FreshDumpTests(TestCase):
    @mock.patch('android_ui_dump.time.sleep')
    def test_transient_137_then_fresh_tree(self,sleep):
        calls=[]
        def shell(*args):
            calls.append(args)
            if args[0]=='rm':return b''
            if args[0]=='uiautomator':
                if calls.count(args)==1:raise subprocess.CalledProcessError(137,args)
                return b'UI hierarchy dumped'
            return b'<hierarchy><node text="fresh"/></hierarchy>'
        self.assertEqual(fresh_nodes(shell,'/tmp/ui.xml')[0].get('text'),'fresh')
        self.assertEqual(calls.count(('rm','-f','/tmp/ui.xml')),2)
        self.assertEqual(calls.count(('cat','/tmp/ui.xml')),1)
        sleep.assert_called_once_with(1)

    @mock.patch('android_ui_dump.time.sleep')
    def test_null_root_is_bounded(self,sleep):
        calls=[]
        def shell(*args):
            calls.append(args)
            return b'ERROR: null root node returned by UiTestAutomationBridge'
        with self.assertRaisesRegex(AssertionError,'UI hierarchy unavailable'):
            fresh_nodes(shell,'/tmp/ui.xml')
        self.assertEqual(calls.count(('uiautomator','dump','/tmp/ui.xml')),3)
        self.assertNotIn(('cat','/tmp/ui.xml'),calls)

    @mock.patch('android_ui_dump.time.sleep')
    def test_dump_timeout_retries_only_alive_device(self,sleep):
        count=[0]
        def shell(*args):
            if args[0]=='rm':return b''
            if args[0]=='getprop':return b'1'
            if args[0]=='uiautomator':
                count[0]+=1
                if count[0]==1:raise subprocess.TimeoutExpired(args,30)
                return b'Dumped'
            return b'<hierarchy><node text="fresh"/></hierarchy>'
        self.assertEqual(fresh_nodes(shell,'/tmp/ui.xml')[0].get('text'),'fresh')
        self.assertEqual(count[0],2)
        sleep.assert_called_once_with(1)

    @mock.patch('android_ui_dump.time.sleep')
    def test_dead_device_timeout_not_retried(self,sleep):
        def shell(*args):
            if args[0]=='rm':return b''
            if args[0]=='getprop':return b''
            raise subprocess.TimeoutExpired(args,30)
        with self.assertRaises(subprocess.TimeoutExpired):
            fresh_nodes(shell,'/tmp/ui.xml')
        sleep.assert_not_called()

    def test_other_failure_is_not_retried(self):
        def shell(*args):
            if args[0]=='rm':return b''
            raise subprocess.CalledProcessError(1,args)
        with self.assertRaises(subprocess.CalledProcessError):
            fresh_nodes(shell,'/tmp/ui.xml')

class BootstrapTests(TestCase):
    def nodes(self,text='',edit=False):
        return [ET.Element('node',{'text':text,'class':'android.widget.EditText' if edit else 'android.widget.TextView'})]
    @mock.patch.object(bootstrap,'time')
    @mock.patch.object(bootstrap,'start')
    @mock.patch.object(bootstrap,'shell')
    @mock.patch.object(bootstrap,'focus_app',return_value=True)
    @mock.patch.object(bootstrap,'fresh_nodes')
    @mock.patch.object(bootstrap.subprocess,'check_output',return_value=b'PNG')
    @mock.patch.object(bootstrap.Path,'write_bytes')
    def test_only_launcher_anr_recovered(self,write,screen,fresh,focus,shell,start,clock):
        clock.monotonic.return_value=0
        fresh.side_effect=[self.nodes("Pixel Launcher isn't responding"),self.nodes(edit=True)]
        bootstrap.run()
        shell.assert_called_once_with('am','force-stop',bootstrap.LAUNCHER)
        self.assertEqual(start.call_count,2)
        write.assert_called_once_with(b'PNG')
    @mock.patch.object(bootstrap,'time')
    @mock.patch.object(bootstrap,'start')
    @mock.patch.object(bootstrap,'shell')
    @mock.patch.object(bootstrap,'fresh_nodes')
    def test_app_anr_not_recovered(self,fresh,shell,start,clock):
        clock.monotonic.return_value=0
        fresh.return_value=self.nodes("IQ Play Box isn't responding")
        with self.assertRaisesRegex(AssertionError,'Unexpected application ANR'):
            bootstrap.run()
        shell.assert_not_called()

if __name__=='__main__':main()
