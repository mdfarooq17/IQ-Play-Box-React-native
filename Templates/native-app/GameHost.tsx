import React, {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,BackHandler,Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {bundles} from './gameBundle';
import {icons} from './symbols';
import {receiver,restoreGame,saveGame} from './gameStore';
import type {ProfileDatabase} from './profileStore';
import {FREE_PLAY_TEST_MODE} from './catalog';
import type {GamePreview} from './catalog';

type Bundle = (typeof bundles)[keyof typeof bundles];
type Props = {game:GamePreview; owner:string; db:ProfileDatabase; onExit:()=>void};
export function GameHost(props:Props) {
  const bundle:Bundle|undefined = bundles[props.game.id as keyof typeof bundles];
  if (!bundle) return <SafeAreaView style={styles.root}><Text style={styles.text}>Game is not packaged.</Text>
    <Pressable onPress={props.onExit} style={styles.button}><Text style={styles.text}>Exit</Text></Pressable></SafeAreaView>;
  return <SessionHost key={props.owner+':'+props.game.id} {...props} bundle={bundle}/>;
}
function SessionHost({game,owner,db,onExit,bundle}:Props&{bundle:Bundle}) {
  const [source,setSource] = useState<{html:string} | null>(null);
  const [ready,setReady] = useState(false);
  const [minSplash,setMinSplash] = useState(false);
  const [paused,setPaused] = useState(AppState.currentState === 'background');
  const [failed,setFailed] = useState(false);
  const [stateAck,setStateAck] = useState<boolean|null>(null);
  const [closing,setClosing] = useState(false);
  const web = useRef<WebView<unknown>>(null);
  const session = useMemo(() => ({
    sessionId: Date.now().toString(36) + Math.random().toString(36).slice(2),
    gameId: bundle.manifest.id, protocol: bundle.manifest.protocol, count:bundle.count,
    testRewards: ['candy-pop','traffic','bus-jam'].includes(bundle.manifest.id)&&FREE_PLAY_TEST_MODE,
    lifecycleAck:['traffic','bus-jam','bubbles'].includes(bundle.manifest.id),
  }),[bundle]);
  const receive = useMemo(() => receiver(session),[session]);
  const sent = useRef(0);
  const writes = useRef(Promise.resolve());
  const leaving = useRef(false);
  const rewardPending = useRef(false);
  const pendingLifecycle=useRef<{id:string;paused:boolean;timer:ReturnType<typeof setTimeout>|null}|null>(null);
  const queued=useRef<{type:string,payload:object}[]>([]);
  const openedAt = useRef(Date.now());
  const trace = useCallback((stage:string)=>{
    // QA-only startup milestones; never log profiles, checkpoint content or URLs.
    if(FREE_PLAY_TEST_MODE) console.info('[IQPlayBox QA] '+session.gameId+' '+stage+' '+(Date.now()-openedAt.current)+'ms');
  },[session.gameId]);
  const fail = useCallback((reason:string)=>{
    if(!leaving.current){trace('failed:'+reason);setFailed(true);}
  },[trace]);
  const send = useCallback((type:string,payload:object={})=>{
    if(leaving.current)return;
    if(session.lifecycleAck&&pendingLifecycle.current){queued.current.push({type,payload});return;}
    web.current?.postMessage(JSON.stringify({...session,messageId:String(++sent.current),type,payload}));
  },[session]);
  const stopLifecycle=useCallback(()=>{
    const p=pendingLifecycle.current;
    if(p?.timer)clearTimeout(p.timer);
    pendingLifecycle.current=null;
  },[]);
  const sendLifecycle=useCallback((value:boolean)=>{
    if(leaving.current||pendingLifecycle.current)return;
    const id=String(++sent.current),type=value?'HOST_PAUSE':'HOST_RESUME';
    const raw=JSON.stringify({...session,messageId:id,type,payload:{}});
    const pending={id,paused:value,timer:null as ReturnType<typeof setTimeout>|null};
    pendingLifecycle.current=pending;
    let attempts=0;
    const transmit=()=>{
      if(leaving.current||pendingLifecycle.current!==pending)return;
      if(attempts>=6){stopLifecycle();fail('lifecycle-ack-timeout');return;}
      attempts++;
      web.current?.postMessage(raw); // same session and message ID on every retry
      pending.timer=setTimeout(transmit,700);
    };
    transmit();
  },[session,stopLifecycle,fail]);
  const exit = useCallback(() => {
    if (!leaving.current) {
      leaving.current = true;
      stopLifecycle();queued.current=[];
      setClosing(true);
      void writes.current.then(onExit);
    }
    return true;
  },[onExit,stopLifecycle]);

  useEffect(() => {
    let active = true;
    restoreGame(db,session.gameId,session.count).then(saved => {
      if (active) {
        trace('checkpoint-restored');
        setSource({html:bundle.html.replace('__CONFIG__',JSON.stringify({...session,saved}).replace(/</g,'\\u003c'))});
      }
    }).catch(() => {if(active)fail('checkpoint-restore');});
    const app = AppState.addEventListener('change', state => {
      if (state !== 'active') {setPaused(true);}
    });
    const back = BackHandler.addEventListener('hardwareBackPress',exit);
    const splashTimer = setTimeout(()=>setMinSplash(true),850);
    return () => {active=false; app.remove(); back.remove(); clearTimeout(splashTimer);stopLifecycle();};
  },[db,session,exit,bundle,trace,fail,stopLifecycle]);

  useEffect(() => {
    if(failed)return;
    if (!ready) {
      // Don't consume the actual WebView startup budget while waiting for local SQLite.
      const timer = setTimeout(() => fail(source?'bridge-ready-timeout':'checkpoint-restore-timeout'),source&&session.lifecycleAck?30000:12000);
      return () => clearTimeout(timer);
    }
    if(minSplash){
      if(session.lifecycleAck){
        if(stateAck!==paused&&!pendingLifecycle.current)sendLifecycle(paused);
      }else send(paused?'HOST_PAUSE':'HOST_RESUME');
    }
  },[ready,minSplash,paused,send,source,fail,session.lifecycleAck,stateAck,sendLifecycle,failed]);

  function message(raw:string) {
    if (leaving.current || failed) {return;}
    const event = receive(raw);
    if(!event&&!ready)trace('bridge-message-rejected-before-ready');
    if (event === 'ready') {trace('bridge-ready');setReady(true);}
    else if (event === 'failed') {fail('game-error');}
    else if(event&&'kind' in event&&event.kind==='host-state-ack'){
      const p=pendingLifecycle.current;
      if(!p||p.id!==event.hostMessageId||p.paused!==event.paused){fail('lifecycle-ack-mismatch');return;}
      trace(event.paused?'host-ack-paused':'host-ack-active');
      stopLifecycle();setStateAck(event.paused);
      const deferred=queued.current;queued.current=[];for(const msg of deferred)send(msg.type,msg.payload);
    }
    else if (event && 'kind' in event && event.kind==='test-reward') {
      if(rewardPending.current){return;}
      rewardPending.current=true;
      const respond=(approved:boolean)=>{rewardPending.current=false;send('HOST_TEST_REWARD',{approved});};
      Alert.alert('Test reward', 'Preview only. No advertisement, payment or diamond deduction. Continue for the '+event.reason+'?',[
        {text:'Cancel',style:'cancel',onPress:()=>respond(false)},
        {text:'Continue',onPress:()=>respond(true)},
      ],{cancelable:false});
    } else if (event && typeof event==='object' && !('kind' in event)) {
      writes.current = writes.current.then(() => saveGame(db,owner,session.gameId,event))
        .catch(() => fail('checkpoint-save'));
    }
  }

  const coverVisible=failed||!ready||!minSplash||paused||closing||(session.lifecycleAck&&stateAck!==paused);
  // Android WebView's virtual accessibility tree can remain empty if its own
  // importance is toggled from no-hide-descendants after a cold load. Traffic
  // keeps the provider stable; the non-collapsible parent alone hides the
  // descendants behind the blocking native overlay.
  const trafficAccessibility=session.gameId==='traffic';
  useEffect(()=>{
    // A game/Resume interaction dismissed the modal overlay. Return real
    // native input focus once to the active Traffic document; focus its
    // noninteractive heading in the DOM rather than activating a control.
    if(trafficAccessibility&&!coverVisible)web.current?.requestFocus();
  },[trafficAccessibility,coverVisible]);
  const webSurface=source&&!failed&&<WebView<unknown> ref={web} source={source} style={styles.root}
            originWhitelist={['*']} onShouldStartLoadWithRequest={request => request.url === 'about:blank'}
            allowFileAccess={false} domStorageEnabled={false} javaScriptCanOpenWindowsAutomatically={false}
            setBuiltInZoomControls={false} setDisplayZoomControls={false} scalesPageToFit={false}
            bounces={false} overScrollMode="never" scrollEnabled={false}
            importantForAccessibility={trafficAccessibility?'yes':session.lifecycleAck&&coverVisible?'no-hide-descendants':'auto'}
            accessibilityElementsHidden={!trafficAccessibility&&session.lifecycleAck&&coverVisible}
            onMessage={event => message(event.nativeEvent.data)}
            onLoadStart={()=>trace('web-load-start')} onLoadEnd={()=>trace('web-load-end')}
            onError={()=>fail('web-load-error')} onContentProcessDidTerminate={()=>fail('content-process-terminated')}
            onRenderProcessGone={()=>fail('renderer-process-gone')} />;
  return (
    <SafeAreaProvider style={styles.root}>
      <SafeAreaView style={styles.root}>
        <View style={styles.bar}>
          <Pressable accessibilityRole="button" accessibilityLabel="‹ Exit" onPress={exit} style={styles.button}><Image source={icons.back} style={styles.controlIcon} accessible={false}/><Text style={styles.text}>Exit</Text></Pressable>
          <Text style={styles.title}>{bundle.manifest.name}</Text>
          <Pressable accessibilityRole="button" disabled={!ready || !minSplash || failed || (session.lifecycleAck&&stateAck!==paused)} onPress={() => setPaused(!paused)} style={styles.button}>
            <Image source={paused?icons.play:icons.pause} style={styles.controlIcon} accessible={false}/><Text style={styles.text}>{paused ? 'Resume' : 'Pause'}</Text>
          </Pressable>
        </View>
        <View style={styles.root}>
          {trafficAccessibility?<View collapsable={false} style={styles.root}
            importantForAccessibility={coverVisible?'no-hide-descendants':'auto'}
            accessibilityElementsHidden={coverVisible} pointerEvents={coverVisible?'none':'auto'}>
            {webSurface}
          </View>:webSurface}
          {coverVisible && <View style={styles.cover} accessibilityViewIsModal={session.lifecycleAck}>
            {!failed&&!closing&&(!ready||!minSplash) && <>
              <Image source={game.cover} style={styles.splashImage} resizeMode="cover"/>
              <Text style={styles.splashTitle}>{game.title}</Text>
              <ActivityIndicator color="#efb942" size="large"/>
            </>}
            <Text style={styles.text}>{failed ? 'Game or save failed. Exit and try again.' :
              closing ? 'Closing…' : ready&&minSplash&&paused ? 'Paused' : 'Getting your game ready…'}</Text>
          </View>}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
const styles = StyleSheet.create({
  root:{flex:1,backgroundColor:'#151332'},
  bar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  button:{paddingVertical:14,paddingHorizontal:9,flexDirection:'row',alignItems:'center',gap:4},
  controlIcon:{width:21,height:21},
  text:{color:'white',fontSize:16,fontWeight:'700',textAlign:'center'},
  title:{color:'white',fontSize:17,fontWeight:'800',textAlign:'center',flexShrink:1},
  cover:{...StyleSheet.absoluteFill,backgroundColor:'#151332',alignItems:'center',justifyContent:'center',gap:20,padding:24},
  splashImage:{width:'88%',maxWidth:280,aspectRatio:1.42,borderRadius:20,borderWidth:2,borderColor:'#efb942'},
  splashTitle:{color:'#fff',fontSize:28,fontWeight:'900',textAlign:'center'},
});
