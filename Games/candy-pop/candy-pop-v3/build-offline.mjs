// Rebuild the generated native WebView module from the recovered TypeScript source.
import {build} from 'esbuild';
import {mkdirSync,readFileSync,writeFileSync,renameSync,copyFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const cwd=dirname(fileURLToPath(import.meta.url));
const target=resolve(cwd,'..');
// Bundle official pre-minified Phaser once, not its large raw source graph.
mkdirSync(resolve(target,'assets'),{recursive:true});
copyFileSync(resolve(cwd,'node_modules/phaser/dist/phaser.min.js'),resolve(target,'assets/phaser.min.js'));
copyFileSync(resolve(cwd,'node_modules/phaser/LICENSE.md'),resolve(target,'assets/PHASER-LICENSE.txt'));
const localPhaser={name:'local-phaser-vendor',setup(b){
  b.onResolve({filter:/^phaser$/},()=>({path:'phaser-global',namespace:'local-phaser'}));
  b.onLoad({filter:/.*/,namespace:'local-phaser'},()=>({contents:'export default window.Phaser;',loader:'js'}));
}};
await build({plugins:[localPhaser],absWorkingDir:cwd,entryPoints:['src/main.tsx'],bundle:true,minify:true,format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"production"'},legalComments:'inline',outfile:resolve(target,'game.js')});
const js=resolve(target,'game.js');
writeFileSync(js,readFileSync(js,'utf8').replace(/<\/script/gi,'<\\/script'));
renameSync(resolve(target,'game.css'),resolve(target,'styles.css'));
mkdirSync(resolve(cwd,'dist'),{recursive:true});
await build({absWorkingDir:cwd,entryPoints:['src/gameConfig.ts'],bundle:true,platform:'node',format:'cjs',outfile:resolve(cwd,'dist/levels.cjs')});
const levels=createRequire(import.meta.url)('./dist/levels.cjs').LEVELS;
writeFileSync(resolve(target,'levels.json'),JSON.stringify(levels,null,2)+'\n');
