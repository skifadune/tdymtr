export const THEMES = [
  { id: 'dark', name: 'Nightfall', tones: 'Midnight navy · lime', scheme: 'dark', background: '#10151d' },
  { id: 'light', name: 'Paper Day', tones: 'Ivory · olive', scheme: 'light', background: '#f5f4ef' },
  { id: 'vector', name: 'Vector', tones: 'Bright white · tangerine', scheme: 'light', background: '#fff8f1' },
  { id: 'tide', name: 'Deep Tide', tones: 'Deep teal · seafoam', scheme: 'dark', background: '#0c1c20' },
  { id: 'lilac', name: 'Lilac Hour', tones: 'Lavender · plum', scheme: 'light', background: '#f5f1fa' },
];

export function themeById(id) {
  return THEMES.find(theme => theme.id === id);
}

export function applyTheme(id) {
  const theme = themeById(id) ?? THEMES[0];
  document.documentElement.dataset.theme = theme.scheme;
  document.documentElement.dataset.colorway = theme.id;
  document.querySelector('meta[name="theme-color"]').content = theme.background;
}
