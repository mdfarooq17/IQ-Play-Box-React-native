"""Recover the original eight seeded levels from the user-supplied Flutter web build.
Usage: python recover_levels.py <IQPlayBox-Playable-Web-Preview(1).zip>
Outputs JSON on stdout. Does not execute Flutter or load the rest of the web app.
"""
import hashlib,json,subprocess,sys,zipfile
p=sys.argv[1]
expected='3889ea4046be57184fb1415c618d44fb921bad737272dcba64d01e2ece2e4747'
assert hashlib.sha256(open(p,'rb').read()).hexdigest()==expected, 'Not the exact recovered user archive'
with zipfile.ZipFile(p) as z:
    src=z.read('IQPlayBox-Preview/web/main.dart.js').decode()
start=src.index('A.yW.prototype=')
end=src.index('A.cr.prototype=',start)
random_code=src[start:end].strip()
assert 'wD(a)' in random_code and 'mk()' in random_code and 'nm(a)' in random_code
program=r"""
const vm=require('node:vm');
const original=require('node:fs').readFileSync(0,'utf8');
const context=vm.createContext({A:{yW:function(){this.a=this.b=0},h:e=>e,aum:s=>Error(s)},B:{h:{bf:(a,b)=>Math.trunc(a/b)}}});
vm.runInContext(original,context,{timeout:1000});
function rng(seed){const r=new context.A.yW();r.wD(seed);return r}
const result=[];
for(let level=1;level<=8;level++){
 const seed=level*411+607,r=rng(seed),cells=[],colors=level<4?4:5,depth=3+Math.floor((level-1)/2),shots=24+level;
 for(let row=0;row<depth;row++){for(let col=0;col<(row%2?8:9);col++){
  cells.push([row*9+col,(Math.floor(col/3)+Math.floor(row/2)+r.nm(2)+level)%colors])
 }}
 const nextIndices=Array.from({length:shots+1},(_,remaining)=>Array.from({length:5},(_,i)=>rng(level*117+remaining*501).nm(i+1)));
 result.push({id:level,seed,shots,cells,nextIndices});
}
process.stdout.write(JSON.stringify(result,null,2)+'\n');
"""
result=subprocess.run(['node','-e',program],input=random_code,text=True,capture_output=True,check=True)
print(result.stdout,end='')
