import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const game = path => read('Games/glow-grid/'+path);
const manifest = JSON.parse(game('game.json'));
const levels = JSON.parse(game('levels.json'));
const html = game('index.html')
  .replace('/* CSS */',()=>game('styles.css'))
  .replace('/* SDK */',()=>read('SDK/bridge.js'))
  .replace('__LEVELS__',JSON.stringify(levels))
  .replace('/* GAME */',()=>game('game.js'));
writeFileSync(resolve(process.argv[2]),'export const bundle = '+JSON.stringify({manifest,html,count:levels.length})+' as const;\n');
