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
  if (file.endsWith('.webp')) await convert('Assets/brand/'+file,file.slice(0,-5),file==='iq-play-box.webp'?640:240);
}
const games = [];
for (const folder of readdirSync('Games',{withFileTypes:true})) {
  if (!folder.isDirectory()) continue;
  const root = 'Games/'+folder.name+'/';
  const m = JSON.parse(readFileSync(root+'game.json','utf8'));
  if (m.id !== folder.name || !/^[a-z0-9-]+$/.test(m.id) ||
      !Number.isSafeInteger(m.defaultPrice) || m.defaultPrice < 0 ||
      !['playable','preview'].includes(m.status) ||
      (m.status==='playable' && m.protocol!=='iqplaybox-game/1')) throw Error(root);
  if (m.catalogVisible === false) continue; // Retired games retain sources and saved data, but no consumer launch entry.
  await convert(root+m.cover,m.id,640);
  games.push({order:m.order,id:m.id,title:m.name,category:m.category[0].toUpperCase()+m.category.slice(1),
    diamondPrice:m.defaultPrice,subtitle:m.subtitle,available:m.status==='playable'});
}
const lines = games.sort((a,b)=>a.order-b.order).map(({order,...game})=>
  '  '+JSON.stringify(game).slice(0,-1)+", cover: require('./art/"+game.id+".png')},");
writeFileSync(app+'/src/listings.ts','export const listings = [\n'+lines.join('\n')+'\n] as const;\n');
// Full-color custom artwork recovered from the approved IQ Play Box asset set.
const iconNames = ['all','profile','search','heart','liked','game','puzzle','brain','word','strategy','racing','arcade','adventure','arrow','close','play','lock','back','pause'];
const exportsList = [];
for (const name of iconNames) {
  await convert('Assets/icons/'+name+'.webp','icon_'+name,120);
  exportsList.push("  "+name+": require('./art/icon_"+name+".png'),");
}
writeFileSync(app+'/src/symbols.ts','export const icons:Record<string,number> = {\n'+exportsList.join('\n')+'\n};\n');
for (const [key,colors] of Object.entries({header:['#5222f5','#8032fb','#ba48f5'],banner:['#ff6300','#fa006f','#bd35db']})) {
  const stops=colors.map((color,i)=>'<stop offset="'+(i*50)+'%" stop-color="'+color+'"/>').join('');
  const arc=key==='banner'?'<circle cx="590" cy="80" r="225" fill="none" stroke="white" stroke-opacity=".12" stroke-width="44"/>':'';
  await convert(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="170"><defs><linearGradient id="a" x2="100%" y2="65%">'+stops+'</linearGradient></defs><rect width="800" height="170" fill="url(#a)"/>'+arc+'</svg>'),key,800);
}

for (const [density,size] of Object.entries({mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192})) {
  const folder=app+'/android/app/src/main/res/mipmap-'+density;
  mkdirSync(folder,{recursive:true});
  for (const name of ['ic_launcher','ic_launcher_round']) {
    await sharp('Assets/brand/iq-play-box-mark.webp').resize(size,size,{fit:'contain',background:'#662de8'})
      .png().toFile(folder+'/'+name+'.png');
  }
}
