const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const source=read('game.js'),context=vm.createContext({console})
vm.runInContext(read('assets/matter.min.js'),context)
vm.runInContext(source.slice(source.indexOf('const W=360'),source.indexOf('const scenery=bgUrl'))+'\nglobalThis.verify={levels,judge,extendStroke,blocked,strokeSize,sample,makeRun};',context)
const {levels,judge,extendStroke,blocked,sample,makeRun}=context.verify
assert.equal(JSON.stringify(levels),JSON.stringify(JSON.parse(read('levels.json'))))
for(const l of levels){assert.equal(l.ms,l.i<3?4000:5000);assert.equal(judge(l,l.shelters),'win',l.name)}
console.log('24 original authored shelter solutions win with original 4s / 5s')
const level=levels[0],points=[[60,180]]
extendStroke(level,points,[60,250])
assert.ok(points.at(-1)[1]<212)
const count=points.length
extendStroke(level,points,[120,201])
assert.ok(points.length>count&&points.at(-1)[0]>94)
assert.ok(sample(points,2).every(p=>!blocked(level,p)))
assert.notEqual(judge(level,[[120,180],[140,180]]),'win')
const nativeRoof=[];extendStroke(level,nativeRoof,[72,203]);extendStroke(level,nativeRoof,[275,203]);assert.equal(judge(level,nativeRoof),'win')
const split=levels[15]
assert.equal(split.name,'Split Shelter')
const wallStroke=[[140,225]];extendStroke(split,wallStroke,[205,225])
assert.ok(wallStroke.at(-1)[0]<167 && sample(wallStroke,2).every(p=>!blocked(split,p)))
// Actual original level 16: sealed near-wall roof, and genuinely open free stroke.
function measure(path){
  const r=makeRun(split,path),start=r.ink.position.y;let minWall=Infinity,minBee=Infinity
  while(!r.win&&!r.reason){
    r.tick()
    for(const p of sample(r.transformed(),2)){
      for(const b of split.blocks)minWall=Math.min(minWall,Math.hypot(Math.max(b.x-p[0],0,p[0]-b.x-b.w),Math.max(b.y-p[1],0,p[1]-b.y-b.h)))
      for(const b of r.bees)minBee=Math.min(minBee,Math.hypot(p[0]-b.position.x,p[1]-b.position.y))
    }
  }
  return {win:r.win,reason:r.reason,minWall,minBee,fall:r.ink.position.y-start}
}
const sealed=measure([[89,184],[162,159],[190,159],[265,157]])
assert.ok(sealed.win&&sealed.minWall>=4.7&&sealed.minBee>=10.25,JSON.stringify(sealed))
const falling=measure([[90,130],[150,130]])
assert.ok(!falling.win&&falling.reason==='A bee slipped through'&&falling.fall>30&&falling.minWall>=4.7&&falling.minBee>=10.25,JSON.stringify(falling))
console.log('Level 16 near-wall seal holds, wall penetration blocked, unpinned line falls and open route loses')
console.log('wall blocks solid stroke penetration, continuous stroke extends around wall, open gap loses')
const provenance=JSON.parse(read('source/provenance.json'))
for(const a of provenance.art){
  const m=source.match(new RegExp('const '+a.sourceKey+'\\s*=\\s*[\'\"]data:image/webp;base64,([^\'\"]+)'))
  assert.ok(m,a.sourceKey)
  const bytes=Buffer.from(m[1],'base64')
  assert.equal(bytes.length,a.bytes)
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),a.sha256)
}
console.log('all four user-provided original sprite/background binaries exact SHA-256')
