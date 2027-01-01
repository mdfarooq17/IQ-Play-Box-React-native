/**
 * Test-only, native-host-owned ads foundation. Games must never receive unit IDs.
 * No native ad package is imported here. All external serving is disabled by default.
 * Official IDs: https://developers.google.com/admob/android/test-ads
 * https://developers.google.com/admob/ios/test-ads
 */
export type Platform = 'android' | 'ios';
export type Format = 'appOpen' | 'anchoredBanner' | 'inlineBanner' | 'fixedBanner' |
  'interstitial' | 'rewarded' | 'rewardedInterstitial' | 'native' | 'nativeVideo';
export type FullscreenFormat = 'appOpen' | 'interstitial' | 'rewarded' | 'rewardedInterstitial';
export type BannerFormat = 'anchoredBanner' | 'inlineBanner' | 'fixedBanner' | 'native' | 'nativeVideo';
export const TEST_AD_UNIT_IDS: Readonly<Record<Platform, Readonly<Record<Format,string>>>> = Object.freeze({
  android: Object.freeze({
    appOpen: 'ca-app-pub-3940256099942544/9257395921',
    anchoredBanner: 'ca-app-pub-3940256099942544/9214589741',
    inlineBanner: 'ca-app-pub-3940256099942544/9214589741',
    fixedBanner: 'ca-app-pub-3940256099942544/6300978111',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
    rewardedInterstitial: 'ca-app-pub-3940256099942544/5354046379',
    native: 'ca-app-pub-3940256099942544/2247696110',
    nativeVideo: 'ca-app-pub-3940256099942544/1044960115',
  }),
  ios: Object.freeze({
    appOpen: 'ca-app-pub-3940256099942544/5575463023',
    anchoredBanner: 'ca-app-pub-3940256099942544/2435281174',
    inlineBanner: 'ca-app-pub-3940256099942544/2435281174',
    fixedBanner: 'ca-app-pub-3940256099942544/2934735716',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
    rewardedInterstitial: 'ca-app-pub-3940256099942544/6978759866',
    native: 'ca-app-pub-3940256099942544/3986624511',
    nativeVideo: 'ca-app-pub-3940256099942544/2521693316',
  }),
});
export const FULLSCREEN_COOLDOWN_MS = 120_000;
export type RewardKind = 'hint' | 'life' | 'time' | 'restart';
/** Snapshot from trusted native host; never deserialize this from the game WebView. */
export type AdContext = {
  /** Trusted age/consent classification; never infer adult eligibility from a game message or age alone. */
  audience: 'adult' | 'child' | 'teen-under-consent' | 'unknown';
  parentVerified: boolean;
  developerPreview: boolean;
  online: boolean;
  foreground: boolean;
  screen: 'loading' | 'home' | 'details' | 'result' | 'playing' | 'paused' | 'other';
  activePlayMs: number;
  sessionsCompleted: number;
  backgroundMs: number;
  profileId: string | null;
  gameId: string | null;
  levelId: string | null;
  sessionId: string | null;
};
export const DISABLED_AD_CONTEXT: AdContext = Object.freeze({
  audience:'unknown', parentVerified:false, developerPreview:false, online:false,
  foreground:false, screen:'other', activePlayMs:0, sessionsCompleted:0, backgroundMs:0,
  profileId:null, gameId:null, levelId:null, sessionId:null,
});
export type FullscreenOpportunity = {
  kind: 'levelComplete' | 'gameOver'; eventId:string; sessionId:string;
} | {
  kind:'rewardOffer'; eventId:string; sessionId:string; format:'rewarded'|'rewardedInterstitial';
  reward:RewardKind; optIn:boolean; offerDescribed:boolean; canDecline:boolean;
} | {
  kind:'resumeLoading'; eventId:string; explicitPreview:boolean;
};
/** Caps must come from trusted native per-game rules, not a WebView message. */
export type RewardCaps = Readonly<Partial<Record<RewardKind,number>>>;
export type RewardClaim = Readonly<{
  profileId:string; gameId:string; levelId:string; sessionId:string;
  opportunityId:string; reward:RewardKind; cap:number;
}>;
/**
 * Host's durable store must atomically check/decrement the level cap, deduplicate
 * opportunityId and apply the award to this specific owner/session. A plain
 * localStorage flag or a WebView-supplied success result does not satisfy this.
 */
export interface RewardLedger {
  canClaim(claim:RewardClaim):Promise<boolean>;
  claimOnce(claim:RewardClaim):Promise<boolean>;
}
export type FullscreenOutcome = Readonly<{shown:boolean; earned:boolean}>;
export type BannerSlot = Readonly<{
  format:BannerFormat; slotId:string; labeled:boolean; reservedSpace:boolean; awayFromControls:boolean;
}>;
/**
 * Injectable native-side provider; only accepts IDs selected by native service.
 * prepare() should preload without showing, respecting abort/lifecycle. dispose()
 * must cancel pending loads and remove ads. showFullscreen resolves after the ad
 * has dismissed or failed and earned=true only for verified SDK earned callback.
 * Native SDK must not initialize until prepare is called.
 */
export interface TestAdAdapter {
  readonly testOnly:true;
  prepare(ids:Readonly<Partial<Record<Format,string>>>, signal:AbortSignal):Promise<void>;
  ready(format:Format):boolean;
  showFullscreen(format:FullscreenFormat, unitId:string):Promise<FullscreenOutcome>;
  mountBanner(slot:BannerSlot, unitId:string):()=>void;
  dispose():void;
}
export type AdResult =
  | {status:'skipped'; reason:string}
  | {status:'dismissed'|'rewarded'|'failed'; reason?:string};
const nonEmpty=(value:string|null):value is string => typeof value==='string' && value.length>0 && value.length<=160;
const validDuration=(value:number) => Number.isFinite(value) && value>=0;
const eligible=(context:AdContext,enabled:boolean) =>
  enabled && context.audience==='adult' && context.parentVerified===true &&
  context.developerPreview===true && context.online===true && context.foreground===true;
export function canShowBanner(context:AdContext,slot:BannerSlot,enabled:boolean):boolean {
  return eligible(context,enabled) && ['home','details','result'].includes(context.screen) &&
    nonEmpty(slot.slotId) && slot.labeled && slot.reservedSpace && slot.awayFromControls;
}
type Decision = {format:FullscreenFormat; claim?:RewardClaim} | {reason:string};
/** All decisions are derived from trusted state and adapter availability, not game-supplied caps or ad IDs. */
export function decideFullscreen(
  context:AdContext, opportunity:FullscreenOpportunity, now:number, lastClosed:number|null,
  enabled:boolean, caps:RewardCaps,
):Decision {
  if (!eligible(context,enabled)) return {reason:'disabled/offline/protected-or-unknown'};
  if (!nonEmpty(opportunity.eventId) || !validDuration(now)) return {reason:'invalid-event'};
  if (lastClosed!==null && (!validDuration(lastClosed)||now-lastClosed<FULLSCREEN_COOLDOWN_MS)) {
    return {reason:'cooldown'};
  }
  if (opportunity.kind==='resumeLoading') {
    // AdMob explicitly excludes Families apps from app-open serving, including adult preview.
    return {reason:'families-app-open-ineligible'};
  }
  if (!nonEmpty(context.sessionId) || context.sessionId!==opportunity.sessionId) {
    return {reason:'stale-session'};
  }
  if (opportunity.kind==='levelComplete' || opportunity.kind==='gameOver') {
    return context.screen==='result' && validDuration(context.activePlayMs) &&
      context.activePlayMs>=FULLSCREEN_COOLDOWN_MS
      ? {format:'interstitial'} : {reason:'not-natural-break-or-too-soon'};
  }
  if (opportunity.kind==='rewardOffer') {
    const cap=caps[opportunity.reward];
    if (!Number.isInteger(cap) || cap===undefined || cap<1 || cap>5 ||
        !['rewarded','rewardedInterstitial'].includes(opportunity.format) || !opportunity.optIn || !opportunity.offerDescribed || !opportunity.canDecline ||
        !['result','details','paused'].includes(context.screen) || !nonEmpty(context.profileId) ||
        !nonEmpty(context.gameId) || !nonEmpty(context.levelId)) return {reason:'invalid-opt-in-or-cap'};
    return {format:opportunity.format,claim:{
      profileId:context.profileId,gameId:context.gameId,levelId:context.levelId,sessionId:context.sessionId,
      opportunityId:opportunity.eventId,reward:opportunity.reward,cap,
    }};
  }
  return {reason:'unsupported-opportunity'};
}
export type AdServiceOptions = {
  platform:Platform; adapter:TestAdAdapter; ledger:RewardLedger;
  /** Compile-time dev-preview flag from native host. Leave false for release. */
  enabled?:boolean; clock?:()=>number;
};
export class AdService {
  private context:AdContext=DISABLED_AD_CONTEXT;
  private lastClosed:number|null=null;
  private inFlight=false;
  private loaded=false;
  private generation=0;
  private loadAbort:AbortController|null=null;
  private banner:(()=>void)|null=null;
  private readonly seen=new Set<string>();
  private readonly options:AdServiceOptions;
  constructor(options:AdServiceOptions) { this.options=options; }
  private now():number {return (this.options.clock??(()=>globalThis.performance?.now()??Date.now()))();}
  private enabled():boolean {return this.options.enabled===true && this.options.adapter.testOnly===true;}
  private usable():boolean {return eligible(this.context,this.enabled());}
  private ready(format:Format):boolean {try{return this.options.adapter.ready(format);}catch{return false;}}
  /** Host calls on profile switch, foreground/background, connectivity and screen change. */
  updateContext(next:AdContext):void {
    const previous=this.context;
    this.context={...next};
    if (this.banner && (previous.screen!==next.screen || previous.profileId!==next.profileId || !this.usable())) this.hideBanner();
    if (!this.usable() || previous.profileId!==next.profileId || previous.audience!==next.audience) {
      this.generation++;
      this.loaded=false;
      this.loadAbort?.abort();
      this.loadAbort=null;
      try {this.options.adapter.dispose();} catch {/* adapter must not stop game */}
    }
  }
  /** Safe best effort. Caller must not wait for this to render gameplay. */
  async prepare():Promise<boolean> {
    if (!this.usable()) return false;
    if (this.loaded) return true;
    if (this.loadAbort) return false;
    const epoch=this.generation;
    const abort=new AbortController();
    this.loadAbort=abort;
    try {
      // Do not preload app-open even in developer mode: Families apps are ineligible.
      const {appOpen:unused,...allowed}=TEST_AD_UNIT_IDS[this.options.platform];
      void unused;
      await this.options.adapter.prepare(allowed,abort.signal);
      if (epoch!==this.generation || abort.signal.aborted || !this.usable()) return false;
      this.loaded=true;
      return true;
    } catch {return false;}
    finally {if(this.loadAbort===abort)this.loadAbort=null;}
  }
  hideBanner():void {
    const release=this.banner;
    this.banner=null;
    try {release?.();} catch {/* hide failure must not stop gameplay */}
  }
  showBanner(slot:BannerSlot):boolean {
    if (this.banner||this.inFlight||!this.loaded||!['anchoredBanner','inlineBanner','fixedBanner','native','nativeVideo'].includes(slot.format)||!canShowBanner(this.context,slot,this.enabled())||
        !this.ready(slot.format)) return false;
    try {
      this.banner=this.options.adapter.mountBanner(slot,TEST_AD_UNIT_IDS[this.options.platform][slot.format]);
      return true;
    } catch {return false;}
  }
  /** Never waits for an ad to load and never enqueues. A missing ad is an ordinary skip. */
  async show(opportunity:FullscreenOpportunity,caps:RewardCaps={}):Promise<AdResult> {
    const skip=(reason:string):AdResult=>({status:'skipped',reason});
    if (!nonEmpty(opportunity.eventId)) return skip('invalid-event');
    const key=JSON.stringify([this.context.profileId,this.context.sessionId,opportunity.eventId]);
    if (this.seen.has(key)) return skip('duplicate');
    // Consume opportunities on receipt, including skips, to prohibit deferred retries.
    this.seen.add(key);
    if(this.seen.size>2048)this.seen.delete(this.seen.values().next().value as string);
    if (this.inFlight) return skip('busy');
    let decision=decideFullscreen(this.context,opportunity,this.now(),this.lastClosed,this.enabled(),caps);
    if ('reason' in decision) return skip(decision.reason);
    if (!this.loaded || !this.ready(decision.format)) return skip('not-ready');
    const epoch=this.generation;
    const initialContext=this.context;
    this.inFlight=true;
    let attempted=false;
    try {
      if (decision.claim && !await this.options.ledger.canClaim(decision.claim)) return skip('reward-cap-or-duplicate');
      // Context may change during durable ledger access; never show a stale request.
      if (epoch!==this.generation || initialContext.profileId!==this.context.profileId ||
          initialContext.screen!==this.context.screen || initialContext.sessionId!==this.context.sessionId) return skip('stale-context');
      decision=decideFullscreen(this.context,opportunity,this.now(),this.lastClosed,this.enabled(),caps);
      if ('reason' in decision) return skip(decision.reason);
      if (!this.loaded || !this.ready(decision.format)) return skip('not-ready');
      this.hideBanner();
      attempted=true;
      const outcome=await this.options.adapter.showFullscreen(
        decision.format,TEST_AD_UNIT_IDS[this.options.platform][decision.format]);
      if (!outcome.shown) return {status:'failed',reason:'ad-not-shown'};
      if (decision.claim && outcome.earned) {
        // The claim targets original owner/session, never a newly selected profile.
        const granted=await this.options.ledger.claimOnce(decision.claim);
        return granted?{status:'rewarded'}:{status:'dismissed',reason:'reward-already-recorded'};
      }
      return {status:'dismissed'};
    } catch {return {status:'failed',reason:'adapter-or-ledger-failed'};}
    finally {
      // Conservatively cap even an attempted failure (no retry storm/back-to-back ad).
      if(attempted)this.lastClosed=this.now();
      this.inFlight=false;
    }
  }
  dispose():void {
    this.updateContext(DISABLED_AD_CONTEXT);
    this.hideBanner();
  }
}
/** Default adapter makes zero requests and grants no ads. Safe in offline/release flows. */
export class NoAdsAdapter implements TestAdAdapter {
  readonly testOnly=true as const;
  async prepare(_ids:Readonly<Partial<Record<Format,string>>>,_signal:AbortSignal):Promise<void>{}
  ready(_format:Format):boolean{return false;}
  async showFullscreen(_format:FullscreenFormat,_unitId:string):Promise<FullscreenOutcome>{
    return {shown:false,earned:false};
  }
  mountBanner(_slot:BannerSlot,_unitId:string):()=>void{return ()=>{};}
  dispose():void{}
}
