import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  SafeAreaView, StatusBar, ScrollView, View, Text, TextInput,
  Pressable, StyleSheet, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import {colors, spacing} from './src/theme';
import {filterPreviewGames, gameCategories, previewGames} from './src/catalog';
import type {FilterCategory, GamePreview} from './src/catalog';
import {addProfile, removeProfile, renameProfile, selectProfile} from './src/profiles';
import type {PlayerProfiles} from './src/profiles';

import {GameHost} from './src/GameHost';
import {open} from '@op-engineering/op-sqlite';
import {loadProfiles, saveProfiles} from './src/profileStore';

import {emptyWallet, initWallet, owns, priceFor, readWallet, startPreview, unlock} from './src/wallet';

let database: ReturnType<typeof open> | undefined;
function getDatabase() {
  return database ??= open({name: 'iqplaybox.sqlite'});
}

type Tab = 'Games' | 'Activities' | 'Diamonds' | 'Profile';

export default function App(): React.JSX.Element {
  const [profiles, setProfiles] = useState<PlayerProfiles>({players: [], activeId: null});
  const [draftName, setDraftName] = useState('');
  const [profileFormMode, setProfileFormMode] = useState<'create' | 'edit' | null>(null);
  const [profileError, setProfileError] = useState('');
  const playerName = profiles.players.find(player => player.id === profiles.activeId)?.nickname ?? 'Guest Player';
  const profileCreated = profiles.activeId !== null && profileFormMode === null;
  const [tab, setTab] = useState<Tab>('Games');
  const [category, setCategory] = useState<FilterCategory>('All');
  const [query, setQuery] = useState('');
  const [playing,setPlaying] = useState(false);
  const [selectedGame, setSelectedGame] = useState<GamePreview | null>(null);
  const games = useMemo(() => filterPreviewGames(category, query), [category, query]);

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
        if (!cancelled) { setProfiles(state); setWallet(savedWallet); }
      } catch {
        if (!cancelled) { setLoadFailed(true); }
      } finally {
        if (!cancelled) { setLoading(false); }
      }
    }
    void restore();
    return () => { cancelled = true; };
  }, [attempt]);

  if (loading || loadFailed) {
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
  function begin() {
    try {
      const cleaned = draftName.trim();
      const next = profileFormMode === 'edit' && profiles.activeId
        ? renameProfile(profiles, profiles.activeId, cleaned)
        : addProfile(profiles, {
            id: 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10),
            nickname: cleaned,
          });
      void persist(next, () => {
        setProfileError('');
        setDraftName('');
        setProfileFormMode(null);
        setTab('Games');
      });
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to update player');
    }
  }
  function deleteCurrentProfile() {
    if (!profiles.activeId) {return;}
    const id = profiles.activeId;
    Alert.alert('Remove player?', 'Remove ' + playerName + ' and their wallet history from this device? This cannot be undone.', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Remove', style: 'destructive', onPress: () => void persist(removeProfile(profiles, id), () => {setDraftName(''); setProfileError('');})},
    ]);
  }

  if (playing && profiles.activeId && selectedGame?.id === 'glow-grid') {
    return <GameHost owner={profiles.activeId} db={getDatabase()} onExit={() => setPlaying(false)} />;
  }

  if (!profileCreated) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar barStyle="dark-content" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.welcome}>
          <View style={styles.logo}><Text style={styles.logoText}>IQ</Text></View>
          <Text style={styles.welcomeTitle}>IQ Play Box</Text>
          <Text style={styles.welcomeSubtitle}>Your world of games and learning</Text>
          <View style={styles.form}>
            <Text style={styles.label}>{profileFormMode === 'edit' ? 'Edit your player' : 'Create your player'}</Text>
            <TextInput style={styles.field} placeholder="Player nickname" placeholderTextColor="#938BA6" maxLength={18}
              value={draftName} onChangeText={setDraftName} accessibilityLabel="Player nickname" />
            {profileError ? <Text style={styles.error}>{profileError}</Text> : null}
            <PrimaryButton label={profileFormMode === 'edit' ? 'Save player' : 'Start Exploring'} onPress={begin} />
            {profileFormMode !== null && <PrimaryButton label="Cancel" onPress={() => {setProfileFormMode(null); setProfileError('');}} />}
            <Text style={styles.small}>Players are saved on this device. No internet required.</Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <View><Text style={styles.headerTitle}>IQ Play Box</Text><Text style={styles.headerSubtitle}>Hi, {playerName}!</Text></View>
        <View style={styles.diamondPill}><Text style={styles.diamondText}>💎 {wallet.balance} test</Text></View>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {selectedGame ? (
          <>
            <Pressable accessibilityRole="button" onPress={() => setSelectedGame(null)}><Text style={styles.back}>‹ Back to games</Text></Pressable>
            <View style={styles.hero}><Text style={styles.heroEmoji}>{selectedGame.emoji}</Text><Text style={styles.heroTitle}>{selectedGame.title}</Text><Text style={styles.heroSubtitle}>{selectedGame.subtitle}</Text></View>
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
                    <Text style={styles.small}>{wallet.history.some(entry => entry.game === null) ? 'Not enough test diamonds.' : 'Open Diamonds to start your wallet preview.'}</Text>
                  )}
                </>
              )}
              </>
              )}
              <PrimaryButton label="Back to catalog" onPress={() => setSelectedGame(null)} />
            </View>
          </>
        ) : tab === 'Games' ? (
          <>
            <View style={styles.hero}><Text style={styles.heroBadge}>PLAY • LEARN • EXPLORE</Text><Text style={styles.heroTitle}>Find your next favorite game</Text><Text style={styles.heroSubtitle}>Offline-first entertainment for everyone.</Text></View>
            <TextInput style={styles.search} value={query} onChangeText={setQuery} placeholder="Search games..."
              placeholderTextColor="#938BA6" accessibilityLabel="Search games" />
            <Text style={styles.section}>Categories</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categories}>
              {gameCategories.map(item => <Pressable key={item} accessibilityRole="button" accessibilityState={{selected: category === item}}
                onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.selectedChip]}>
                <Text style={[styles.chipText, category === item && styles.selectedChipText]}>{item}</Text>
              </Pressable>)}
            </ScrollView>
            <View style={styles.sectionRow}><Text style={styles.section}>Games</Text><Text style={styles.counter}>{games.length} found</Text></View>
            {games.map(game => <Pressable key={game.id} onPress={() => openGame(game)} style={styles.gameCard} accessibilityRole="button" accessibilityLabel={'View ' + game.title}>
              <View style={styles.gameArt}><Text style={styles.gameEmoji}>{game.emoji}</Text></View>
              <View style={styles.gameCopy}><Text style={styles.cardTitle}>{game.title}</Text><Text style={styles.cardSubtitle}>{game.category}</Text><Text style={styles.gameStatus}>{game.available ? 'Play free · Offline' : (owns(wallet, game) ? 'Test unlocked' : '💎 ' + priceFor(wallet, game) + ' test') + ' · Coming soon'}</Text></View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>)}
            {games.length === 0 && <Text style={styles.body}>No games match your search.</Text>}
          </>
        ) : tab === 'Activities' ? (
          <Placeholder title="Activities" emoji="🧠" detail="Educational quizzes will appear here. Some will load from Firebase, but bundled activities will work offline." />
        ) : tab === 'Diamonds' ? (
          <View style={styles.panel}>
            <Text style={styles.label}>{playerName} · Wallet preview</Text>
            <Text style={styles.section}>💎 {wallet.balance} test diamonds</Text>
            <Text style={styles.body}>Test unlocks stay on this device. They won’t carry over to playable games or affect your email reward.</Text>
            {!wallet.history.some(entry => entry.game === null) && <PrimaryButton label="Get 30 test diamonds" onPress={() => {
              if (profiles.activeId) { void updateTrial(profiles.activeId); }
            }} />}
            <Text style={styles.section}>History</Text>
            {!wallet.history.length && <Text style={styles.small}>No transactions yet.</Text>}
            {wallet.history.map(entry => (
              <View key={entry.game ?? 'trial'} style={styles.profileOption}>
                <View style={styles.gameCopy}>
                  <Text style={styles.cardTitle}>{entry.game ? previewGames.find(g => g.id === entry.game)?.title ?? entry.game : 'Trial credit'}</Text>
                  <Text style={styles.small}>{new Date(entry.time).toLocaleString()}</Text>
                </View>
                <Text style={styles.label}>{entry.delta > 0 ? '+' : ''}{entry.delta} 💎</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.panel}>
            <Text style={styles.section}>Player profile</Text>
            <Text style={styles.body}>Nickname: {playerName}</Text>
            <Text style={styles.small}>Saved on this device only. Clearing app data removes your players.</Text>
            <Text style={styles.label}>Choose a player</Text>
            {profiles.players.map(player => <Pressable key={player.id} accessibilityRole="button"
              accessibilityState={{selected: player.id === profiles.activeId}}
              style={[styles.profileOption, player.id === profiles.activeId && styles.profileSelected]}
              onPress={() => void persist(selectProfile(profiles, player.id))}>
              <Text style={styles.cardTitle}>{player.nickname}</Text>
              <Text style={styles.cardSubtitle}>{player.id === profiles.activeId ? 'Current player' : 'Switch player'}</Text>
            </Pressable>)}
            <PrimaryButton label="Add player" onPress={() => {setDraftName(''); setProfileError(''); setProfileFormMode('create');}} />
            <PrimaryButton label="Change nickname" onPress={() => {setDraftName(playerName); setProfileError(''); setProfileFormMode('edit');}} />
            <PrimaryButton label="Remove current player" onPress={deleteCurrentProfile} />
          </View>
        )}
      </ScrollView>
      <View style={styles.tabs}>
        {(['Games', 'Activities', 'Diamonds', 'Profile'] as Tab[]).map((item) => (
          <Pressable key={item} accessibilityRole="tab" accessibilityState={{selected: tab === item}}
            onPress={() => {setTab(item); setSelectedGame(null);}} style={[styles.tab, tab === item && styles.tabActive]}>
            <Text style={[styles.tabText, tab === item && styles.tabTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}
function PrimaryButton({label, onPress}: {label: string; onPress: () => void}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.primaryButton}><Text style={styles.primaryButtonText}>{label}</Text></Pressable>;
}
function Placeholder({title, emoji, detail}: {title: string; emoji: string; detail: string}) {
  return <View style={styles.panel}><Text style={styles.heroEmoji}>{emoji}</Text><Text style={styles.section}>{title}</Text><Text style={styles.body}>{detail}</Text></View>;
}
const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.background},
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
  content: {padding: spacing.lg, paddingBottom: spacing.xxl},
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
  profileOption: {borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12},
  profileSelected: {borderColor: colors.primary, backgroundColor: '#F1EBFF'},
  error: {color: '#B42318', fontSize: 13},
});
