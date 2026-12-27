// Only bundled, playable entries can set available to true.
export type GameCategory = 'Racing' | 'Puzzle' | 'Adventure' | 'Brain';
export type GamePreview = Readonly<{
  id: string;
  title: string;
  category: GameCategory;
  subtitle: string;
  diamondPrice: number;
  available: boolean;
  emoji: string;
}>;

export const previewGames: readonly GamePreview[] = [
  {id:'glow-grid', title:'Glow Grid', category:'Puzzle', subtitle:'Light every tile in 12 offline puzzles', diamondPrice:0, available:true, emoji:'✨'},
  { id: 'super-drive', title: 'Super Drive', category: 'Racing', subtitle: 'Driving and challenges', diamondPrice: 25, available: false, emoji: '🏎️' },
  { id: 'puppy-rescue', title: 'Puppy Rescue', category: 'Adventure', subtitle: 'Protect the puppy', diamondPrice: 10, available: false, emoji: '🐶' },
  { id: 'candy-pop', title: 'Candy Pop', category: 'Puzzle', subtitle: 'Match colorful candy', diamondPrice: 20, available: false, emoji: '🍬' },
  { id: 'arrow-escape', title: 'Arrow Escape', category: 'Brain', subtitle: 'Solve arrow challenges', diamondPrice: 15, available: false, emoji: '🧩' },
];
export const gameCategories = ['All', 'Racing', 'Puzzle', 'Adventure', 'Brain'] as const;
export type FilterCategory = typeof gameCategories[number];
export function filterPreviewGames(category: FilterCategory, search: string): readonly GamePreview[] {
  const q = search.trim().toLocaleLowerCase();
  return previewGames.filter(game =>
    (category === 'All' || game.category === category) &&
    (!q || (game.title + ' ' + game.category + ' ' + game.subtitle).toLocaleLowerCase().includes(q))
  );
}
