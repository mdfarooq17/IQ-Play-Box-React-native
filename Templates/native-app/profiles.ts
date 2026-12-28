/**
 * Pure local player-profile state for the Phase 1 prototype.
 * No Firebase, storage, navigation or React imports.
 * profileStore.ts handles persistence separately.
 */
export type Player = Readonly<{ id: string; nickname: string; age?:string; avatar?:string }>;
export type PlayerProfiles = Readonly<{
  players: readonly Player[];
  activeId: string | null;
}>;

const MAX_PROFILES = 8;
const VALID_NICKNAME = /^.{2,18}$/u;

function normalizedName(value: string): string {
  const name = value.trim();
  if (!VALID_NICKNAME.test(name)) {
    throw new Error('Enter a nickname between 2 and 18 characters.');
  }
  return name;
}

export function addProfile(state: PlayerProfiles, player: Player): PlayerProfiles {
  if (state.players.length >= MAX_PROFILES) {
    throw new Error('You can create up to 8 players on this device.');
  }
  if (!player.id || state.players.some(item => item.id === player.id)) {
    throw new Error('This player ID already exists.');
  }
  const nickname = normalizedName(player.nickname);
  return {...state, players: [...state.players, {id: player.id, nickname}], activeId: player.id};
}

export function selectProfile(state: PlayerProfiles, id: string): PlayerProfiles {
  if (!state.players.some(item => item.id === id)) {
    throw new Error('Player not found.');
  }
  return {...state, activeId: id};
}

export function renameProfile(state: PlayerProfiles, id: string, nickname: string): PlayerProfiles {
  if (!state.players.some(item => item.id === id)) {
    throw new Error('Player not found.');
  }
  const name = normalizedName(nickname);
  return {...state, players: state.players.map(item =>
    item.id === id ? {...item, nickname: name} : item)};
}

export function removeProfile(state: PlayerProfiles, id: string): PlayerProfiles {
  if (!state.players.some(item => item.id === id)) {
    throw new Error('Player not found.');
  }
  const players = state.players.filter(item => item.id !== id);
  const activeId = state.activeId === id ? (players[0]?.id ?? null) : state.activeId;
  return {players, activeId};
}
