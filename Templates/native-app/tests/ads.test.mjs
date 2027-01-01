import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AdService, TEST_AD_UNIT_IDS, NoAdsAdapter, DISABLED_AD_CONTEXT,
  FULLSCREEN_COOLDOWN_MS} from '../ads.ts';
const adult={...DISABLED_AD_CONTEXT,audience:'adult',developerPreview:true,parentVerified:true,
  online:true,foreground:true,screen:'result',activePlayMs:120000,sessionsCompleted:1,
  backgroundMs:600000,profileId:'p',gameId:'g',levelId:'1',sessionId:'s'};
const inter=(eventId,kind='levelComplete',sessionId='s')=>({kind,eventId,sessionId});
const reward=(eventId,extra={})=>({kind:'rewardOffer',eventId,sessionId:'s',format:'rewarded',
  reward:'hint',optIn:true,offerDescribed:true,canDecline:true,...extra});
const banner={format:'anchoredBanner',slotId:'home-bottom',labeled:true,reservedSpace:true,awayFromControls:true};
function fixture({enabled=true, earned=true}={}){
  let now=1000;const calls=[];const claims=[];let ready=true;let outcome={shown:true,earned};
  let wait=null;
  const adapter={testOnly:true,async prepare(ids,_signal){calls.push(['prepare',ids]);},
    ready:()=>ready, async showFullscreen(format,id){calls.push(['show',format,id]);if(wait) await wait;return outcome;},
    mountBanner(slot,id){calls.push(['banner',slot,id]);return ()=>calls.push(['unmount']);},
    dispose(){calls.push(['dispose']);}};
  const ledger={async canClaim(c){return !claims.some(x=>x.opportunityId===c.opportunityId)&&claims.filter(x=>
    x.profileId===c.profileId&&x.gameId===c.gameId&&x.levelId===c.levelId&&x.reward===c.reward).length<c.cap;},
    async claimOnce(c){if(!await this.canClaim(c))return false;claims.push(c);return true;}};
  const service=new AdService({platform:'android',adapter,ledger,enabled,clock:()=>now});
  return {service,adapter,ledger,calls,claims, tick(ms){now+=ms;},setReady(value){ready=value;},
    setOutcome(value){outcome=value;},setWait(p){wait=p;}};
}
const showCount=f=>f.calls.filter(e=>e[0]==='show').length;
const prepareCount=f=>f.calls.filter(e=>e[0]==='prepare').length;
async function activated(f,extra={}){f.service.updateContext({...adult,...extra});assert.equal(await f.service.prepare(),true);}
test('official sample IDs; app-open IDs are retained but not preloaded',async()=>{
  assert.equal(TEST_AD_UNIT_IDS.android.interstitial,'ca-app-pub-3940256099942544/1033173712');
  assert.equal(TEST_AD_UNIT_IDS.ios.rewarded,'ca-app-pub-3940256099942544/1712485313');
  assert.equal(TEST_AD_UNIT_IDS.android.inlineBanner,TEST_AD_UNIT_IDS.android.anchoredBanner);
  const f=fixture(); await activated(f);
  assert.equal('appOpen' in f.calls.find(e=>e[0]==='prepare')[1],false);
  assert.ok(Object.values(f.calls.find(e=>e[0]==='prepare')[1]).every(x=>x.startsWith('ca-app-pub-3940256099942544/')));
});
test('disabled, child, protected teen, unknown, offline, unverified parent and background never initialize',async()=>{
  for(const [extra,enabled] of [[{},false],[{audience:'child'},true],[{audience:'teen-under-consent'},true],[{audience:'unknown'},true],
    [{online:false},true],[{parentVerified:false},true],[{developerPreview:false},true],[{foreground:false},true]]){
    const f=fixture({enabled}); f.service.updateContext({...adult,...extra});
    assert.equal(await f.service.prepare(),false);
    assert.equal((await f.service.show(inter('e'))).status,'skipped');
    assert.equal(prepareCount(f),0);assert.equal(showCount(f),0);
    assert.equal(f.service.showBanner(banner),false);
  }
});
test('app open never shows for Families app, even adult developer resume loading',async()=>{
  const f=fixture();await activated(f,{screen:'loading'});
  assert.equal((await f.service.show({kind:'resumeLoading',eventId:'open',explicitPreview:true})).reason,'families-app-open-ineligible');
  assert.equal(showCount(f),0);
});
test('forced ads only at valid results after at least two minutes active play and correct session',async()=>{
  const f=fixture();await activated(f,{activePlayMs:119999});
  assert.equal((await f.service.show(inter('one'))).status,'skipped');
  f.service.updateContext({...adult,screen:'playing'});
  assert.equal((await f.service.show(inter('two'))).status,'skipped');
  f.service.updateContext(adult);
  assert.equal((await f.service.show(inter('three','gameOver','other'))).reason,'stale-session');
  assert.equal((await f.service.show(inter('four','gameOver'))).status,'dismissed');
  assert.equal(showCount(f),1);
});
test('cooldown shared across game IDs, profiles, and rewarded ads; no event replay',async()=>{
  const f=fixture();await activated(f);
  assert.equal((await f.service.show(inter('one'))).status,'dismissed');
  f.tick(FULLSCREEN_COOLDOWN_MS-1);
  f.service.updateContext({...adult,profileId:'q',gameId:'h',sessionId:'z'});
  await f.service.prepare();
  assert.equal((await f.service.show(inter('two','gameOver','z'))).reason,'cooldown');
  f.tick(1);
  assert.equal((await f.service.show(inter('two','gameOver','z'))).reason,'duplicate');
  assert.equal((await f.service.show(reward('three',{sessionId:'z'}),{hint:2})).status,'rewarded');
  assert.equal((await f.service.show(inter('four','gameOver','z'))).reason,'cooldown');
  assert.equal(f.claims[0].profileId,'q');
});
test('reward requires optional described offer, trusted cap and SDK earned callback',async()=>{
  const f=fixture();await activated(f);
  for(const [id,extra,caps] of [['a',{optIn:false},{hint:2}],['b',{canDecline:false},{hint:2}],
    ['c',{offerDescribed:false},{hint:2}],['d',{},{}],['e',{}, {hint:6}]]){
    assert.equal((await f.service.show(reward(id,extra),caps)).status,'skipped');
  }
  f.setOutcome({shown:true,earned:false});
  assert.equal((await f.service.show(reward('dismiss'),{hint:2})).status,'dismissed');
  assert.equal(f.claims.length,0);
  f.tick(FULLSCREEN_COOLDOWN_MS);
  f.setOutcome({shown:true,earned:true});
  assert.equal((await f.service.show(reward('earned1'),{hint:2})).status,'rewarded');
  f.tick(FULLSCREEN_COOLDOWN_MS);
  assert.equal((await f.service.show(reward('earned1'),{hint:2})).reason,'duplicate');
  assert.equal((await f.service.show(reward('earned2',{format:'rewardedInterstitial'}),{hint:2})).status,'rewarded');
  f.tick(FULLSCREEN_COOLDOWN_MS);
  assert.equal((await f.service.show(reward('earned3'),{hint:2})).reason,'reward-cap-or-duplicate');
  assert.equal(f.claims.length,2);
});
test('one labeled banner, never over controls, during gameplay or with concurrent fullscreen',async()=>{
  const f=fixture();await activated(f);
  assert.equal(f.service.showBanner({...banner,labeled:false}),false);
  assert.equal(f.service.showBanner({...banner,awayFromControls:false}),false);
  assert.equal(f.service.showBanner(banner),true);
  assert.equal(f.service.showBanner({...banner,slotId:'second'}),false);
  let release;f.setWait(new Promise(r=>release=r));
  const flight=f.service.show(inter('one'));
  assert.ok(f.calls.some(e=>e[0]==='unmount'));
  assert.equal(f.service.showBanner(banner),false);
  assert.equal((await f.service.show(inter('two'))).reason,'busy');
  release();await flight;
  f.service.updateContext({...adult,screen:'playing'});
  assert.equal(f.service.showBanner(banner),false);
});
test('no queued not-ready ad or retry storm on adapter failure',async()=>{
  const f=fixture();await activated(f);f.setReady(false);
  assert.equal((await f.service.show(inter('notReady'))).reason,'not-ready');
  f.setReady(true);
  assert.equal((await f.service.show(inter('notReady'))).reason,'duplicate');
  f.setOutcome({shown:false,earned:false});
  assert.equal((await f.service.show(inter('fail'))).status,'failed');
  assert.equal((await f.service.show(inter('retry'))).reason,'cooldown');
});
test('backgrounding or switching during ledger check prevents stale reward show',async()=>{
  const f=fixture();await activated(f);
  let release;f.ledger.canClaim=()=>new Promise(r=>release=r);
  const request=f.service.show(reward('one'),{hint:2});
  f.service.updateContext({...adult,foreground:false});release(true);
  assert.equal((await request).reason,'stale-context');assert.equal(showCount(f),0);
});
test('default offline adapter never reports ready or grants rewards',async()=>{
  const f=fixture();
  const service=new AdService({platform:'android',adapter:new NoAdsAdapter(),ledger:f.ledger});
  service.updateContext(adult);assert.equal(await service.prepare(),false);
  assert.equal((await service.show(reward('n'),{hint:2})).status,'skipped');
  assert.equal(f.claims.length,0);
});

test('rewarded offer works after explicit pause, never during live play',async()=>{
  const f=fixture();await activated(f,{screen:'playing'});
  assert.equal((await f.service.show(reward('live'),{hint:2})).status,'skipped');
  f.service.updateContext({...adult,screen:'paused'});
  assert.equal((await f.service.show(inter('forced'))).status,'skipped');
  assert.equal((await f.service.show(reward('paused'),{hint:2})).status,'rewarded');
});
test('provider readiness failure is a safe skip, not a gameplay exception',async()=>{
  const f=fixture();await activated(f); f.adapter.ready=()=>{throw Error('broken adapter');};
  assert.equal((await f.service.show(inter('x'))).reason,'not-ready');
  assert.equal(f.service.showBanner(banner),false);
});

test('protective teen/under-consent and unknown profile transitions revoke an adult preview',async()=>{
  for(const audience of ['teen-under-consent','child','unknown']){
    const f=fixture();await activated(f,{screen:'home'});
    assert.equal(f.service.showBanner(banner),true);
    f.service.updateContext({...adult,audience,screen:'home'});
    assert.ok(f.calls.some(e=>e[0]==='unmount'));
    assert.equal(await f.service.prepare(),false);
    assert.equal(f.service.showBanner(banner),false);
    f.service.updateContext({...adult,audience,screen:'result'});
    assert.equal((await f.service.show(reward('protected'),{hint:2})).status,'skipped');
    assert.equal(showCount(f),0);assert.equal(prepareCount(f),1);
  }
});
