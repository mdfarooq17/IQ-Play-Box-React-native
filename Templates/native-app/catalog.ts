import {listings} from './listings';
// Temporary all-free QA policy. Future time-based diamond entitlement must be implemented
// by the host before this flag can be switched off; manifest defaultPrice is preserved.
export const FREE_PLAY_TEST_MODE = true;
export const gameCategories = ['All','Puzzle','Brain','Word','Strategy','Adventure','Racing','Arcade'] as const;
export type FilterCategory = typeof gameCategories[number];
export type GameCategory = Exclude<FilterCategory,'All'>;
export type GamePreview = Readonly<{
  id:string; title:string; category:GameCategory; subtitle:string;
  diamondPrice:number; available:boolean; cover:number;
}>;
export const previewGames: readonly GamePreview[] = listings;

export function filterPreviewGames(category: FilterCategory, search: string): readonly GamePreview[] {
  const q = search.trim().toLocaleLowerCase();
  return previewGames.filter(game =>
    (category === 'All' || game.category === category) &&
    (!q || (game.title + ' ' + game.category + ' ' + game.subtitle).toLocaleLowerCase().includes(q))
  );
}
