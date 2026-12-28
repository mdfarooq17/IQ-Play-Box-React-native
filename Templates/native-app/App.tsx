import React, {useEffect, useRef, useState} from 'react';
import {
  Image, StatusBar, ScrollView, View, Text, BackHandler,
  Pressable, StyleSheet, Alert,
} from 'react-native';
import {colors, spacing} from './src/theme';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {Header,Dock,Home} from './src/Home';
import {Avatar,PlayerForm,Splash,Picker,Activities,Action} from './src/Family';
import {favorites,markFavorite} from './src/favorites';
import {previewGames} from './src/catalog';
import type {FilterCategory, GamePreview} from './src/catalog';
import {addProfile, removeProfile, renameProfile, selectProfile} from './src/profiles';
import type {PlayerProfiles} from './src/profiles';

import {GameHost} from './src/GameHost';
import {open} from '@op-engineering/op-sqlite';
import {loadProfiles, saveProfiles, loggedOut, logout} from './src/profileStore';

import {emptyWallet, initWallet, owns, priceFor, readWallet, startPreview, unlock, completeActivity, activityKey, lastScore} from './src/wallet';

let database: ReturnType<typeof open> | undefined;
function getDatabase() {
  return database ??= open({name: 'iqplaybox.sqlite'});
}

type Tab = 'Games' | 'Activities' | 'Diamonds' | 'Profile';

export default function App(): React.JSX.Element {
  return <SafeAreaProvider><PlayerApp /></SafeAreaProvider>;
}
function PlayerApp() {
  const [profiles, setProfiles] = useState<PlayerProfiles>({players: [], activeId: null});
  const [picker,setPicker]=useState(false);
  const [score,setScore]=useState<number|null>(null);
  const [splash,setSplash]=useState(true);
  const player=profiles.players.find(item=>item.id===profiles.activeId);
  const [profileFormMode, setProfileFormMode] = useState<'create' | 'edit' | null>(null);
  const [profileError, setProfileError] = useState('');
  const playerName = profiles.players.find(player => player.id === profiles.activeId)?.nickname ?? 'Guest Player';
  const profileCreated = profiles.activeId !== null && profileFormMode === null;
  const [tab, setTab] = useState<Tab>('Games');
  const [category, setCategory] = useState<FilterCategory>('All');
  const [query, setQuery] = useState('');
  const [playing,setPlaying] = useState(false);
  const [selectedGame, setSelectedGame] = useState<GamePreview | null>(null);
  const [saved,setSaved] = useState<string[]>([]);
  const [searching,setSearching] = useState(false);
  function go(next:Tab) {
    setTab(next);
    setSelectedGame(null);
    setSearching(false);
    setCategory('All');
    setQuery('');
  }
  async function toggle(id:string) {
    if (!profiles.activeId || saving.current) {return;}
    saving.current=true;
    try {
      setSaved(await markFavorite(getDatabase(),profiles.activeId,id,!saved.includes(id)));
    } catch {
      Alert.alert('Could not update favorites','Please try again.');
    } finally {
      saving.current=false;
    }
  }

  const [wallet, setWallet] = useState(emptyWallet);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const saving = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      try {
        const state = await loadProfiles(getDatabase());
        await initWallet(getDatabase());
        const savedWallet = await readWallet(getDatabase(), 'preview');
        const list=await favorites(getDatabase());
        const signedOut=await loggedOut(getDatabase());
        const latest=await lastScore(getDatabase());
        if (!cancelled) {setPicker(signedOut);setScore(latest);setSaved(list); setProfiles(state); setWallet(savedWallet); }
      } catch {
        if (!cancelled) { setLoadFailed(true); }
      } finally {
        if (!cancelled) { setLoading(false); }
      }
    }
    void restore();
    return () => { cancelled = true; };
  }, [attempt]);

  useEffect(()=>{
    const timer=setTimeout(()=>setSplash(false),950);
    return ()=>clearTimeout(timer);
  },[]);
  useEffect(()=>{
    if (playing) {return;}
    const back=BackHandler.addEventListener('hardwareBackPress',()=>{
      if (profileFormMode) {setProfileFormMode(null);setProfileError('');return true;}
      if (picker) {return false;}
      if (selectedGame) {setSelectedGame(null);return true;}
      if (searching || tab!=='Games' || category!=='All') {go('Games');return true;}
      return false;
    });
    return ()=>back.remove();
  });
  if (splash || loading) {return <Splash/>;}
  if (loadFailed) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.welcome}>
          <Text style={styles.label}>{loading ? 'Loading players…' : 'Could not load local player data.'}</Text>
          {loadFailed && <PrimaryButton label="Try again" onPress={() => {
            setLoadFailed(false);
            setLoading(true);
            setAttempt(value => value + 1);
          }} />}
        </View>
      </SafeAreaView>
    );
  }

  async function persist(next: PlayerProfiles, done?: () => void) {
    if (saving.current) { return; }
    saving.current = true;
    try {
      await saveProfiles(getDatabase(), next);
      try {
        const savedWallet = await readWallet(getDatabase(), 'preview');
        setSaved(await favorites(getDatabase()));
        setScore(await lastScore(getDatabase()));
        setPicker(false);
        setProfiles(next);
        setWallet(savedWallet);
      } catch {
        setLoadFailed(true);
        return;
      }
      done?.();
    } catch {
      Alert.alert('Could not save player', 'Check available device storage and try again.');
    } finally {
      saving.current = false;
    }
  }

  async function updateTrial(owner: string, game?: GamePreview, quote = 0) {
    if (saving.current) { return; }
    saving.current = true;
    try {
      const db = getDatabase();
      if (!game) { await startPreview(db, owner); }
      const next = game ? await unlock(db, owner, 'preview', game, quote) : await readWallet(db, 'preview');
      setWallet(next);
      if (game && !owns(next, game)) {
        Alert.alert('Unlock skipped', 'Check your player, price and test balance.');
      }
    } catch {
      setLoadFailed(true);
    } finally {
      saving.current = false;
    }
  }

  function confirmTrial(game: GamePreview) {
    const owner = profiles.activeId;
    if (!owner) { return; }
    const quote = priceFor(wallet, game);
    Alert.alert('Test unlock for ' + playerName,
      game.title + ' costs ' + quote + ' test diamonds. This only tests the wallet. Gameplay is coming later.', [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Test unlock', onPress: () => void updateTrial(owner, game, quote)},
      ]);
  }

  function openGame(game: GamePreview) {
    setSelectedGame(game);
  }
  function begin(draftName:string,age:string,avatar:string) {
    try {
      const cleaned = draftName.trim();
      const next = profileFormMode === 'edit' && profiles.activeId
        ? renameProfile(profiles, profiles.activeId, cleaned)
        : addProfile(profiles, {
            id: 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10),
            nickname: cleaned,
          });
      const updated={...next,players:next.players.map(item=>item.id===next.activeId?{...item,age,avatar}:item)};
      void persist(updated, () => {
        setProfileError('');
        
        setProfileFormMode(null);
        go(profileFormMode==='edit'?'Profile':'Games');
      });
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to update player');
    }
  }
  function deleteCurrentProfile() {
    if (!profiles.activeId) {return;}
    const id = profiles.activeId;
    Alert.alert('Remove player?', 'Remove ' + playerName + ' and their favorites, game saves, scores and wallet history from this device? This cannot be undone.', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Remove', style: 'destructive', onPress: () => void persist(removeProfile(profiles, id), () => { setProfileError('');})},
    ]);
  }

  if (playing && profiles.activeId && selectedGame?.id === 'glow-grid') {
    return <GameHost owner={profiles.activeId} db={getDatabase()} onExit={() => setPlaying(false)} />;
  }

  function edit() {setProfileError('');setProfileFormMode('edit');}
  function add() {setProfileError('');setProfileFormMode('create');}
  async function leave() {
    if (saving.current) {return;}
    saving.current=true;
    try {await logout(getDatabase());go('Games');setPicker(true);}
    catch {Alert.alert('Could not log out','Please try again.');}
    finally {saving.current=false;}
  }
  if (picker && !profileFormMode && profiles.players.length) {
    return <Picker players={profiles.players} add={add} choose={id=>void persist(selectProfile(profiles,id),()=>go('Games'))}/>;
  }
  if (!profileCreated) {
    return <PlayerForm player={profileFormMode==='edit'?player:undefined} error={profileError} save={begin}
      cancel={profiles.players.length?()=>{setProfileError('');setProfileFormMode(null);}:undefined}/>;
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <Header go={go} balance={wallet.balance} search={()=>{go('Games');setSearching(!searching);}}/>
      <ScrollView key={selectedGame?.id ?? (searching?'search':tab)} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {selectedGame ? (
          <>
            <Pressable accessibilityRole="button" onPress={() => setSelectedGame(null)}><Text style={styles.back}>‹ Back to games</Text></Pressable>
            <View style={styles.hero}><Image source={selectedGame.cover} style={{width:'100%',aspectRatio:1.42,borderRadius:16}}/><Text style={styles.heroTitle}>{selectedGame.title}</Text><Text style={styles.heroSubtitle}>{selectedGame.subtitle}</Text></View>
            <View style={styles.panel}>
              <Text style={styles.cardTitle}>Game details</Text>
              <Text style={styles.body}>Category: {selectedGame.category}</Text>
              {selectedGame.available ? (
                <PrimaryButton label="Play free" onPress={() => setPlaying(true)} />
              ) : (
              <>
              <Text style={styles.small}>Wallet preview only. Gameplay is coming later.</Text>
              {owns(wallet, selectedGame) ? (
                <Text style={styles.label}>Test unlock saved</Text>
              ) : (
                <>
                  <Text style={styles.body}>Price · 💎 {priceFor(wallet, selectedGame)} test diamonds</Text>
                  {wallet.balance >= priceFor(wallet, selectedGame) ? (
                    <PrimaryButton label="Try unlocking" onPress={() => confirmTrial(selectedGame)} />
                  ) : (
                    <Text style={styles.small}>{wallet.history.some(entry => entry.source === 'trial') ? 'Not enough test diamonds.' : 'Open Rewards to start your wallet preview.'}</Text>
                  )}
                </>
              )}
              </>
              )}
              <PrimaryButton label="Back to catalog" onPress={() => setSelectedGame(null)} />
            </View>
          </>
        ) : tab === 'Games' ? (
          <Home wallet={wallet} saved={saved} toggle={toggle} open={openGame}
            searching={searching} close={()=>go('Games')} query={query} setQuery={setQuery}
            category={category} select={setCategory} go={go}/>
        ) : tab === 'Activities' ? (
          <Activities key={playerName} age={player?.age} edit={edit} previous={score}
            earned={wallet.history.some(entry=>entry.source===activityKey())}
            finish={async result=>{
              try {
                const refreshed=await completeActivity(getDatabase(),profiles.activeId!,result);
                setWallet(refreshed);setScore(result);
              } catch(error) {Alert.alert('Unable to save','Try again.');throw error;}
            }}/> 
        ) : tab === 'Diamonds' ? (
          <View style={styles.panel}>
            <Text style={styles.label}>{playerName} · Wallet preview</Text>
            <Text style={styles.section}>💎 {wallet.balance} test diamonds</Text>
            <Text style={styles.body}>Test unlocks stay on this device. They won’t carry over to playable games or affect your email reward.</Text>
            {!wallet.history.some(entry => entry.source === 'trial') && <PrimaryButton label="Get 30 test diamonds" onPress={() => {
              if (profiles.activeId) { void updateTrial(profiles.activeId); }
            }} />}
            <Text style={styles.section}>History</Text>
            {!wallet.history.length && <Text style={styles.small}>No transactions yet.</Text>}
            {wallet.history.map(entry => (
              <View key={entry.source} style={styles.profileOption}>
                <View style={styles.gameCopy}>
                  <Text style={styles.cardTitle}>{entry.game ? previewGames.find(g => g.id === entry.game)?.title ?? entry.game : entry.source==='trial'?'Trial credit':'Skills check'}</Text>
                  <Text style={styles.small}>{new Date(entry.time).toLocaleString()}</Text>
                </View>
                <Text style={styles.label}>{entry.delta > 0 ? '+' : ''}{entry.delta} 💎</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.panel}>
            <View style={{alignItems:'center',gap:6}}>
              <Avatar name={player?.avatar} size={76}/>
              <Text style={styles.label}>{playerName}</Text>
              <Text style={styles.body}>{player?.age?player.age+' years · ':''}On this device</Text>
            </View>
            <Action label="Edit player" onPress={edit}/>
            <Action label={score===null?'Try the skills check':'Skills check · '+score+'/12'} secondary onPress={()=>go('Activities')}/>
            <Action label={'Switch players ('+profiles.players.length+')'} secondary onPress={()=>void leave()}/>
            {profiles.players.length<8&&<Action label="+ Add player" secondary onPress={add}/>}
            <Action label="Log out" secondary onPress={()=>void leave()}/>
            <Pressable style={{padding:12}} onPress={deleteCurrentProfile}>
              <Text style={{color:'#ad285a',textAlign:'center'}}>Remove current player</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
      <Dock tab={tab} go={go}/>
    </SafeAreaView>
  );
}
function PrimaryButton({label, onPress}: {label: string; onPress: () => void}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.primaryButton}><Text style={styles.primaryButtonText}>{label}</Text></Pressable>;
}
const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#f2efff'},
  welcome: {flex: 1, justifyContent: 'center', padding: spacing.xl, alignItems: 'center'},
  logo: {width: 96, height: 96, borderRadius: 30, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg},
  logoText: {fontSize: 39, fontWeight: '900', color: '#FFFFFF'},
  welcomeTitle: {fontSize: 32, fontWeight: '900', color: colors.ink},
  welcomeSubtitle: {fontSize: 15, color: colors.muted, marginTop: 6, textAlign: 'center'},
  form: {backgroundColor: colors.surface, padding: spacing.xl, borderRadius: 22, width: '100%', marginTop: spacing.xxl, gap: 14},
  label: {fontSize: 19, fontWeight: '800', color: colors.ink},
  field: {borderColor: colors.border, borderWidth: 1, paddingHorizontal: spacing.lg, borderRadius: 12, height: 50, color: colors.ink},
  small: {fontSize: 12, color: colors.muted, lineHeight: 19, marginTop: 10},
  header: {backgroundColor: colors.primary, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.lg, minHeight: 80},
  headerTitle: {fontSize: 23, fontWeight: '900', color: '#FFFFFF'},
  headerSubtitle: {fontSize: 13, color: '#E7DDFB', marginTop: 4},
  diamondPill: {backgroundColor: colors.darkSurface, borderRadius: 25, paddingHorizontal: 14, paddingVertical: 10},
  diamondText: {fontSize: 16, fontWeight: '800', color: '#FFFFFF'},
  content: {padding: 16, paddingBottom: 22},
  hero: {backgroundColor: colors.primaryDark, borderRadius: 20, padding: spacing.xl, marginBottom: spacing.xl, alignItems: 'flex-start'},
  heroBadge: {fontSize: 11, fontWeight: '800', color: '#F7D88B', marginBottom: 10},
  heroEmoji: {fontSize: 44, marginBottom: 12},
  heroTitle: {fontSize: 24, fontWeight: '900', color: '#FFFFFF'},
  heroSubtitle: {color: '#E8DFFA', fontSize: 14, marginTop: 9, lineHeight: 20},
  search: {backgroundColor: colors.surface, borderRadius: 14, height: 49, paddingHorizontal: 16, color: colors.ink, borderWidth: 1, borderColor: colors.border},
  section: {fontSize: 21, fontWeight: '900', color: colors.ink, marginTop: 15, marginBottom: 12},
  categories: {marginBottom: 15},
  chip: {paddingHorizontal: 16, paddingVertical: 11, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 24, marginRight: 8},
  selectedChip: {backgroundColor: colors.primary, borderColor: colors.primary},
  chipText: {fontSize: 13, fontWeight: '700', color: colors.ink},
  selectedChipText: {color: '#FFFFFF'},
  sectionRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  counter: {fontSize: 12, color: colors.muted},
  gameCard: {backgroundColor: colors.surface, borderRadius: 18, padding: 11, flexDirection: 'row', alignItems: 'center', marginBottom: 11, borderColor: colors.border, borderWidth: 1},
  gameArt: {width: 78, height: 78, borderRadius: 14, backgroundColor: '#EEE7FF', alignItems: 'center', justifyContent: 'center'},
  gameEmoji: {fontSize: 37},
  gameCopy: {flex: 1, paddingHorizontal: 13, gap: 4},
  cardTitle: {fontSize: 17, fontWeight: '800', color: colors.ink},
  cardSubtitle: {fontSize: 13, color: colors.muted},
  gameStatus: {fontSize: 12, color: colors.primary, fontWeight: '800'},
  chevron: {fontSize: 27, color: colors.muted, padding: 5},
  panel: {backgroundColor: colors.surface, borderRadius: 20, padding: spacing.xl, gap: 12},
  body: {fontSize: 15, lineHeight: 23, color: colors.muted},
  back: {color: colors.primary, fontWeight: '800', marginBottom: 20},
  tabs: {flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: '#FFFFFF', paddingBottom: Platform.OS === 'android' ? 6 : 4, paddingTop: 7},
  tab: {flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11},
  tabActive: {backgroundColor: '#F1EBFF'},
  tabText: {fontSize: 12, color: colors.muted, fontWeight: '700'},
  tabTextActive: {color: colors.primaryDark},
  primaryButton: {backgroundColor: colors.primary, paddingVertical: 15, borderRadius: 13, alignItems: 'center', marginTop: 5},
  primaryButtonText: {color: '#FFFFFF', fontSize: 16, fontWeight: '800'},
  profileOption: {flexDirection:'row', alignItems:'center', borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12},
  profileSelected: {borderColor: colors.primary, backgroundColor: '#F1EBFF'},
  error: {color: '#B42318', fontSize: 13},
});
