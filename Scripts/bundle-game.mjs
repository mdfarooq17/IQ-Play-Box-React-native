import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const bundles = {};
for (const folder of readdirSync(new URL('../Games/',import.meta.url),{withFileTypes:true})) {
  if (!folder.isDirectory()) continue;
  const game = path => read('Games/'+folder.name+'/'+path);
  const manifest=JSON.parse(game('game.json'));
  if (manifest.status !== 'playable') continue;
  if (manifest.id !== folder.name || !/^[a-z0-9-]+$/.test(manifest.id) ||
      manifest.protocol !== 'iqplaybox-game/1') throw Error('Invalid playable manifest: '+folder.name);
  const levels=JSON.parse(game('levels.json'));
  if (!Array.isArray(levels) || !levels.length) throw Error('Missing levels: '+folder.name);
  const template=game('index.html');
  for (const token of ['/* CSS */','/* SDK */','__LEVELS__','/* GAME */','__CONFIG__']) {
    if (template.split(token).length!==2) throw Error('Invalid bundle template: '+folder.name+' '+token);
  }
  let html=template.replace('/* CSS */',()=>game('styles.css'))
    .replace('/* SDK */',()=>read('SDK/bridge.js'))
    .replace('__LEVELS__',JSON.stringify(levels))
    .replace('/* GAME */',()=>game('game.js'));
  if (manifest.vendor) {
    if (!/^assets\/[a-z0-9.-]+\.js$/.test(manifest.vendor) || html.split('/* VENDOR */').length!==2) throw Error('Invalid vendor asset: '+folder.name);
    if (!/^assets\/[a-zA-Z0-9.-]+\.txt$/.test(manifest.vendorLicense||'')) throw Error('Missing vendor license: '+folder.name);
    const license=game(manifest.vendorLicense);
    if (license.includes('*/') || /<\/script/i.test(license)) throw Error('Unsafe inline license: '+folder.name);
    const vendor='/*\n'+license+'\n*/\n'+game(manifest.vendor);
    if (/<\/script/i.test(vendor)) throw Error('Unsafe inline vendor asset: '+folder.name);
    html=html.replace('/* VENDOR */',()=>vendor);
  }
  bundles[manifest.id]={manifest,html,count:levels.length};
}
writeFileSync(resolve(process.argv[2]),'export const bundles = '+JSON.stringify(bundles)+' as const;\n');
