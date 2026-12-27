import React, {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AppState,BackHandler,Pressable,StyleSheet,Text,View} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {bundle} from './gameBundle';
import {receiver,restoreGame,saveGame} from './gameStore';
import type {ProfileDatabase} from './profileStore';

type Props = {owner:string; db:ProfileDatabase; onExit:()=>void};

export function GameHost({owner,db,onExit}:Props) {
  const [source,setSource] = useState<{html:string} | null>(null);
  const [ready,setReady] = useState(false);
  const [paused,setPaused] = useState(AppState.currentState === 'background');
  const [failed,setFailed] = useState(false);
  const [closing,setClosing] = useState(false);
  const web = useRef<WebView<unknown>>(null);
  const session = useMemo(() => ({
    sessionId: Date.now().toString(36) + Math.random().toString(36).slice(2),
    gameId: bundle.manifest.id, protocol: bundle.manifest.protocol, count:bundle.count,
  }),[]);
  const receive = useMemo(() => receiver(session),[session]);
  const sent = useRef(0);
  const writes = useRef(Promise.resolve());
  const leaving = useRef(false);
  const exit = useCallback(() => {
    if (!leaving.current) {
      leaving.current = true;
      setClosing(true);
      void writes.current.then(onExit);
    }
    return true;
  },[onExit]);

  useEffect(() => {
    let active = true;
    restoreGame(db,session.gameId,session.count).then(saved => {
      if (active) {
        setSource({html:bundle.html.replace('__CONFIG__',JSON.stringify({...session,saved}))});
      }
    }).catch(() => setFailed(true));
    const app = AppState.addEventListener('change', state => {
      if (state !== 'active') {setPaused(true);}
    });
    const back = BackHandler.addEventListener('hardwareBackPress',exit);
    return () => {active=false; app.remove(); back.remove();};
  },[db,session,exit]);

  useEffect(() => {
    if (!ready) {
      const timer = setTimeout(() => setFailed(true),12000);
      return () => clearTimeout(timer);
    }
    web.current?.postMessage(JSON.stringify({...session,messageId:String(++sent.current),
      type:paused ? 'HOST_PAUSE' : 'HOST_RESUME'}));
  },[ready,paused,session]);

  function message(raw:string) {
    if (leaving.current || failed) {return;}
    const event = receive(raw);
    if (event === 'ready') {setReady(true);}
    else if (event === 'failed') {setFailed(true);}
    else if (event) {
      writes.current = writes.current.then(() => saveGame(db,owner,session.gameId,event))
        .catch(() => setFailed(true));
    }
  }

  return (
    <SafeAreaProvider style={styles.root}>
      <SafeAreaView style={styles.root}>
        <View style={styles.bar}>
          <Pressable accessibilityRole="button" onPress={exit} style={styles.button}><Text style={styles.text}>‹ Exit</Text></Pressable>
          <Text style={styles.text}>{bundle.manifest.name}</Text>
          <Pressable accessibilityRole="button" disabled={!ready || failed} onPress={() => setPaused(!paused)} style={styles.button}>
            <Text style={styles.text}>{paused ? 'Resume' : 'Pause'}</Text>
          </Pressable>
        </View>
        <View style={styles.root}>
          {source && !failed && <WebView<unknown> ref={web} source={source} style={styles.root}
            originWhitelist={['*']} onShouldStartLoadWithRequest={request => request.url === 'about:blank'}
            allowFileAccess={false} domStorageEnabled={false} javaScriptCanOpenWindowsAutomatically={false}
            onMessage={event => message(event.nativeEvent.data)}
            onError={() => setFailed(true)} onContentProcessDidTerminate={() => setFailed(true)}
            onRenderProcessGone={() => setFailed(true)} />}
          {(failed || !ready || paused || closing) && <View style={styles.cover}>
            <Text style={styles.text}>{failed ? 'Game or save failed. Exit and try again.' :
              closing ? 'Closing…' : paused ? 'Paused' : 'Loading game…'}</Text>
          </View>}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root:{flex:1,backgroundColor:'#151332'},
  bar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  button:{padding:16},
  text:{color:'white',fontSize:17,fontWeight:'700',textAlign:'center'},
  cover:{...StyleSheet.absoluteFill,backgroundColor:'#151332',alignItems:'center',justifyContent:'center'},
});
