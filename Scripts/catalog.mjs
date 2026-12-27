import {readdirSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
const app = resolve('IQ-Play-Box-App');
const sharp = createRequire(app+'/package.json')('sharp');
const out = app+'/src/art';
mkdirSync(out,{recursive:true});
async function convert(source,name,width) {
  await sharp(source).resize({width,withoutEnlargement:true}).png().toFile(out+'/'+name+'.png');
}
for (const file of readdirSync('Assets/brand')) {
  if (file.endsWith('.webp')) await convert('Assets/brand/'+file,file.slice(0,-5),240);
}
const games = [];
for (const folder of readdirSync('Games',{withFileTypes:true})) {
  if (!folder.isDirectory()) continue;
  const root = 'Games/'+folder.name+'/';
  const m = JSON.parse(readFileSync(root+'game.json','utf8'));
  if (m.id !== folder.name || !/^[a-z0-9-]+$/.test(m.id) ||
      !Number.isSafeInteger(m.defaultPrice) || m.defaultPrice < 0 ||
      !['playable','preview'].includes(m.status) ||
      (m.status==='playable' && m.id!=='glow-grid')) throw Error(root);
  await convert(root+m.cover,m.id,640);
  games.push({order:m.order,id:m.id,title:m.name,category:m.category[0].toUpperCase()+m.category.slice(1),
    diamondPrice:m.defaultPrice,subtitle:m.subtitle,available:m.status==='playable'});
}
const lines = games.sort((a,b)=>a.order-b.order).map(({order,...game})=>
  '  '+JSON.stringify(game).slice(0,-1)+", cover: require('./art/"+game.id+".png')},");
writeFileSync(app+'/src/listings.ts','export const listings = [\n'+lines.join('\n')+'\n] as const;\n');
