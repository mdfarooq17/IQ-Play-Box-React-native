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
// Shapes adapted from IQ Play Box's original design system.
const shapes = {
  "profile": "<circle cx=\"12\" cy=\"8\" r=\"4\" /><path d=\"M4 21a8 8 0 0 1 16 0\" />",
  "search": "<circle cx=\"10.8\" cy=\"10.8\" r=\"6.8\" /><path d=\"m16 16 5 5\" />",
  "heart": "<path d=\"M20.8 8.8c0 5.2-8.8 10.1-8.8 10.1S3.2 14 3.2 8.8a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3Z\" />",
  "game": "<path d=\"M6 8h12a4 4 0 0 1 3.8 5l-1.2 4a2 2 0 0 1-3.3 1l-2.1-2H8.8l-2.1 2a2 2 0 0 1-3.3-1l-1.2-4A4 4 0 0 1 6 8Z\" /><path d=\"M7 11v4m-2-2h4m7-1h.01M18 14h.01\" />",
  "puzzle": "<path d=\"M9 3H5a2 2 0 0 0-2 2v4h3a2 2 0 1 1 0 4H3v4a2 2 0 0 0 2 2h4v-3a2 2 0 1 1 4 0v3h4a2 2 0 0 0 2-2v-4h-3a2 2 0 1 1 0-4h3V5a2 2 0 0 0-2-2h-4v3a2 2 0 1 1-4 0z\" />",
  "brain": "<path d=\"M12 4a3 3 0 0 0-5.8 1.1A3.5 3.5 0 0 0 5 11.6a3.3 3.3 0 0 0 2.8 5.5A3 3 0 0 0 12 19z\" /><path d=\"M12 4a3 3 0 0 1 5.8 1.1 3.5 3.5 0 0 1 1.2 6.5 3.3 3.3 0 0 1-2.8 5.5A3 3 0 0 1 12 19M8 9h4m-4 5h4m4-5h-4m4 5h-4\" />",
  "word": "<path d=\"M4 5h16M4 12h16M4 19h16\" /><path d=\"M8 3v4m8-4v4M8 10v4m8-4v4M8 17v4m8-4v4\" />",
  "strategy": "<path d=\"M4 4h6v6H4zM14 4h6v6h-6zM9 14h6v6H9z\" /><path d=\"M10 7h4m-7 3v4h5m5-4v4h-2\" />",
  "racing": "<path d=\"M7 3h10l3 18H4z\" /><path d=\"M9 6h6M8 11h2m4 0h2M7 17h2m6 0h2\" />",
  "arcade": "<circle cx=\"7\" cy=\"12\" r=\"3\" /><circle cx=\"17\" cy=\"8\" r=\"2\" /><circle cx=\"17\" cy=\"16\" r=\"2\" /><path d=\"M10 12h3\" />",
  "adventure": "<path d=\"m12 3 8 4v6c0 4.5-3.4 7.4-8 8-4.6-.6-8-3.5-8-8V7z\" /><path d=\"m9 12 2 2 4-4\" />",
  "arrow": "<path d=\"M5 12h14m-6-6 6 6-6 6\" />",
  "close": "<path d=\"m18 6-12 12M6 6l12 12\" />",
  "play": "<path d=\"m8 5 11 7-11 7z\" />",
  "lock": "<rect x=\"4\" y=\"10\" width=\"16\" height=\"11\" rx=\"2\" /><path d=\"M8 10V7a4 4 0 0 1 8 0v3\" />"
};
const exportsList = [];
for (const [name,shape] of Object.entries({...shapes,liked:shapes.heart})) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" stroke="black" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="'+(name==='liked'?'black':'none')+'">'+shape+'</svg>';
  await convert(Buffer.from(svg),'icon_'+name,96);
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
