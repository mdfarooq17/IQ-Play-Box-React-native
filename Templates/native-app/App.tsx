import React, {useMemo, useState} from 'react';
import {
  SafeAreaView, StatusBar, ScrollView, View, Text, TextInput,
  Pressable, StyleSheet, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import {colors, spacing} from './src/theme';
import {filterPreviewGames, gameCategories} from './src/catalog';
import type {FilterCategory, GamePreview} from './src/catalog';
import {addProfile, removeProfile, renameProfile, selectProfile} from './src/profiles';
import type {PlayerProfiles} from './src/profiles';

type Tab = 'Games' | 'Activities' | 'Diamonds' | 'Profile';

export default function App(): React.JSX.Element {
  const [profiles, setProfiles] = useState<PlayerProfiles>({players: [], activeId: null});
  const [draftName, setDraftName] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const playerName = profiles.players.find(player => player.id === profiles.activeId)?.nickname ?? 'Guest Player';
  const profileCreated = profiles.activeId !== null && !editingProfile;
  const [tab, setTab] = useState<Tab>('Games');
  const [category, setCategory] = useState<FilterCategory>('All');
  const [query, setQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState<GamePreview | null>(null);
  const games = useMemo(() => filterPreviewGames(category, query), [category, query]);

  function openGame(game: GamePreview) {
    setSelectedGame(game);
  }
  function begin() {
    try {
      const cleaned = draftName.trim();
      if (editingProfile && profiles.activeId) {
        setProfiles(previous => renameProfile(previous, previous.activeId!, cleaned));
      } else {
        const id = 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
        setProfiles(previous => addProfile(previous, {id, nickname: cleaned}));
      }
      setProfileError('');
      setEditingProfile(false);
      setTab('Games');
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to update player');
    }
  }
  function deleteCurrentProfile() {
    if (!profiles.activeId) {return;}
    const id = profiles.activeId;
    Alert.alert('Remove player?', 'This preview only stores players in memory. Permanent deletion will be implemented with local storage.', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Remove', style: 'destructive', onPress: () => setProfiles(previous => removeProfile(previous, id))},
    ]);
  }

  if (!profileCreated) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar backgroundColor={colors.primaryDark} barStyle="light-content" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.welcome}>
          <View style={styles.logo}><Text style={styles.logoText}>IQ</Text></View>
          <Text style={styles.welcomeTitle}>IQ Play Box</Text>
          <Text style={styles.welcomeSubtitle}>Your world of games and learning</Text>
          <View style={styles.form}>
            <Text style={styles.label}>{editingProfile ? 'Edit your player' : 'Create your player'}</Text>
            <TextInput style={styles.field} placeholder="Player nickname" placeholderTextColor="#938BA6" maxLength={18}
              value={draftName} onChangeText={setDraftName} accessibilityLabel="Player nickname" />
            {profileError ? <Text style={styles.error}>{profileError}</Text> : null}
            <PrimaryButton label={editingProfile ? 'Save player' : 'Start Exploring'} onPress={begin} />
            {editingProfile && <PrimaryButton label="Cancel" onPress={() => {setEditingProfile(false); setProfileError('');}} />}
            {!editingProfile && profiles.players.length > 0 && <PrimaryButton label="Choose existing player" onPress={() => setEditingProfile(false)} />}
            <Text style={styles.small}>Profiles are temporary until SQLite is integrated. They reset when the app restarts.</Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar backgroundColor={colors.primaryDark} barStyle="light-content" />
      <View style={styles.header}>
        <View><Text style={styles.headerTitle}>IQ Play Box</Text><Text style={styles.headerSubtitle}>Hi, {playerName}!</Text></View>
        <View style={styles.diamondPill}><Text style={styles.diamondText}>💎 0</Text></View>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {selectedGame ? (
          <>
            <Pressable accessibilityRole="button" onPress={() => setSelectedGame(null)}><Text style={styles.back}>‹ Back to games</Text></Pressable>
            <View style={styles.hero}><Text style={styles.heroEmoji}>{selectedGame.emoji}</Text><Text style={styles.heroTitle}>{selectedGame.title}</Text><Text style={styles.heroSubtitle}>{selectedGame.subtitle}</Text></View>
            <View style={styles.panel}>
              <Text style={styles.cardTitle}>Game details</Text>
              <Text style={styles.body}>Category: {selectedGame.category}</Text>
              <Text style={styles.body}>Planned unlock price: 💎 {selectedGame.diamondPrice}</Text>
              <Text style={styles.small}>Coming soon — gameplay and diamond purchases are not yet implemented.</Text>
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
              <View style={styles.gameCopy}><Text style={styles.cardTitle}>{game.title}</Text><Text style={styles.cardSubtitle}>{game.category}</Text><Text style={styles.gameStatus}>Coming soon</Text></View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>)}
            {games.length === 0 && <Text style={styles.body}>No games match your search.</Text>}
          </>
        ) : tab === 'Activities' ? (
          <Placeholder title="Activities" emoji="🧠" detail="Educational quizzes will appear here. Some will load from Firebase, but bundled activities will work offline." />
        ) : tab === 'Diamonds' ? (
          <Placeholder title="Diamonds" emoji="💎" detail="The permanent diamond wallet, registration bonus and unlocking history will be implemented in Phase 3." />
        ) : (
          <View style={styles.panel}>
            <Text style={styles.section}>Player profile</Text>
            <Text style={styles.body}>Nickname: {playerName}</Text>
            <Text style={styles.small}>Local guest profiles. Email sign-in and logout will be integrated later. This preview resets on restart.</Text>
            <Text style={styles.label}>Choose a player</Text>
            {profiles.players.map(player => <Pressable key={player.id} accessibilityRole="button"
              accessibilityState={{selected: player.id === profiles.activeId}}
              style={[styles.profileOption, player.id === profiles.activeId && styles.profileSelected]}
              onPress={() => setProfiles(previous => selectProfile(previous, player.id))}>
              <Text style={styles.cardTitle}>{player.nickname}</Text>
              <Text style={styles.cardSubtitle}>{player.id === profiles.activeId ? 'Current player' : 'Switch player'}</Text>
            </Pressable>)}
            <PrimaryButton label="Add player" onPress={() => {setDraftName(''); setProfileError(''); setEditingProfile(true);}} />
            <PrimaryButton label="Change nickname" onPress={() => {setDraftName(playerName); setProfileError(''); setEditingProfile(true);}} />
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
