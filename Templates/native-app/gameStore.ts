import type {ProfileDatabase} from './profileStore';

export type GlowCheckpoint = {level:number; bits:number; moves:number; score:number};
export type ArrowCheckpoint = {unlocked:number; stars:number[]; screen:'home'|'game'; level:number; removed:number[]; life:number; hints:number; restarts:number; vibrate:boolean};
export type ArrowbudCheckpoint = {top:number;stars:number[];sfx:boolean;music:boolean;buzz:boolean;screen:'home'|'map'|'game';level:number;removed:string;hearts:number;hints:number;usedLife:boolean;usedHint:boolean;elapsed:number;rotation:number[];zoom:number};
export type CandyCheckpoint = {version:1;screen:'map'|'play'|'won'|'lost';level:number;stars:string;scores:number[];board:string;remaining:number[];moves:number;score:number;revives:0|1};
/**
 * Traffic checkpoint contract; native SQLite keys progress by owner and game.
 */
export type TrafficCheckpoint = {
  version:1; screen:'home'|'game'; level:number; stars:string;
  removed:number[]; lives:number; hints:number; heartAds:number;
  hintAds:number; sound:boolean;
};


export type BusCheckpoint = {
  version:1; screen:'home'|'game'; level:number; stars:string;
  gone:number[]; stands:([number,number]|null)[]; hearts:number;
  heartUsed:boolean; extra:boolean; wrong:number; sound:boolean;
};

// Immutable bounds from the exact deterministic recovered generators.
const trafficCounts = [5,6,7,7,8,9,11,13,15,17,19,19,19,20,20,24,24,25,26,24,28,29,29,30,21,32,33,33,32,26,26,26,27,27,28,28,28,29,29,27,30,29,30,31,31,32,32,28,33,33,29,31,34,35,35,32,34,28,34,25,31,33,27,37,30,32,32,31,32,34,28,29,28,36,38,32,41,31,28,29,35,34,33,28,35,36,34,35,39,40,34,37,30,33,31,33,36,31,31,31];
const busCapacities = ["66684","4886888","646648468","6446668466","486484666846","68448466466464","8864664688664448","488844486848644646","86668884644464468868","6846486448664448866488","448486846648468686646444","8886668664846846866688444","486886648686864866686466884","6864884848488484666686884464","846866466444466644866664684464","44844684864448846844444444466488","888844444846648484448686668884866","48464884648686486664646648668464644","884488644648664886666666466464666666","48486484688684486848848686886648468484","4464464884866848464484868464866666444844","84446844668844864466884668484684668688464","4864444444888468884468888684686488468884844","686864444484864868866444844444886484868868864","86868444888466444868666688666646864486664666484","468646446844468486446684848846864688844444644886","44866668464866666668664844884468488488884448884886","8646848444666486668448866464686668684886886664668468","64688648464668484866666444848868688848484444666844848","8644884446464446684484488884486844648484466884868886466","88648864886848846468464866686444686444488466448648448648","648444866648464888868646864486664884848464466448844444888","6444664668648486866648846688884866864848444484486444846666","66686866448488448884688846864664848668644884446846684446488","486888488666868846484486666868464886488888886464666884844864","4488846884868648446864844446646866486664686884644868646884688","44484684664884866686868884848644844846884666848688868448646484","86684844488868446444668844664866444866468646468664866486666688","888668664644668886648886844446886844848866846648848644664668866","4464486864446866884844848484888484688846884686866868886864448484","46646868466886444488684464668886484686646646888848448886466664484","688464484484488648844868486868444864684866464844448688848848888848","6448664846468448646668888864646844468666488888444468484864864664468","86666888446446846664484646664686646864444484464644844848866866448644","888666866646684688468864846688466484488886646666446668466686846686668","4444486668684488468468886868888464666466866646688448684448684846864686","86868464468684888888688688666486884446446866884448688684484646488668446","848684648668844446444444444668846688468444468648648846466644648864688468","6488664666446666446666886664686844884686866444864444666484886844446864846","44884686448866884888484646446646886848668888488486648686886686848464468468","488848684464686446488866686866848646486664466888666646484668844664448686666","884488688446648868644444844866886486446646646666468666644446488644448646648","6644844864886444668686684666446648864448888884648848468868844648884666488888","66446484484446666448488868464444886644488446884668686644666864686886484886446","464646648886484888888846486448888644468866868844448486668466684468868844846444","8466466668644866864464846444486664444688484446888484468488448664488688644666866","84668846664644888866864886684664488446848468448666466646468884468668686644866688","688886468884448688686848484648866848648686686446668668688448686668446648884864484","6864888664868644484846888684868448486468446868888646846668464846688488664884844886","88446864868844486464644446846468484844446886466888664884466464866464886448866688664","844444446488664686468466848868468644444646844448488664884468446644648468646686886466","8486844446648868486868884488468466448688664886846446864688866644444644668448686844844","84668684886664668844866888888888464686648448846484664844664846844686468486848868844884","466866686466866444844684488666684446864648468846868666684446688486664688466644486864484","4648464846684468664664468866644684466648666466664646886646644864864868864846844868888644","4644888884686686888848684664488464486884846464486866448484686448884868446888468846464448","64866848864688664644466846444868888686868864446868884886886644886846686488468864648666848","868446846488484444668884884686468888884484684868684886848486488484864846868668686446486468","4444886446664888884846466844886486648848446446468688668444864486668688664486484888888448486","86446666686868648688686848668448664688644448844486486484648668684864444864684846884866688666","486448464444684884448684886868666446846866468884466644886646646488448464886888868884484664484","6668868866888886848448466466644464884486664886884686848886466846444464464848688488644486444884","48888868488448848866866464686688488446848686846666466868466664468684868846484884888686448848646","648866488466486666484886448644484866464888888866646648664866684868846648648888684666688466484464","4684668646848644848844888866448466666888844848644648848486488666488444464488644684848866864686884","44888648686644466646848666444484668864686848446668666466444886666866684444864684448684884664686648","488666448888686844688466448886486444444886646668884446444848848664466866688448668868888666848466646","6664866668648484468668648866864868668446646668646484868666464888848886886888444468688444464864446488","64684684884888488888684868468648888866864888646684684848644646888448844686888686484466686666864884644","846464864484464464464846468466668644466486888668464684868886468846844848868688688884688444866886844666","884884486466686648684886646866668468884464448868868664688684444446664666448464866686644864444486446846","8646446444888684448688844846666488848848484644644864464646846844664664886488666846686666846466644444648","44448468666488468644888888864684884664888448466668488688448466446888684668866846864844846488466864844464","488848848646464868466666668446884668446668686848848668666868644688688648886644884644468688466848646664884","6686688646886466646466664468464844848466866464446666484886688466884484648664466684844844486644468488486688","66848848666486884886464488464648484666446486864686446486846888664886848846688848646644688884668484646884884","848648664888844484444648688686464864468448888848488844684868866844664844446684864468868448444888444648466848","4866868644846664686864664866666868868864884446868864646664468644846486866866888488848666888684468668466884866","84684884664646864868684488664644888686444464644466688644648886488646468646686688486664686446664444648668446686","666464488888646866464688666646464644848664848648448666846488886446888866868684884686466468644648666864684646488","4864484648448884464684666668468864486866866448664884888446684868486448666444688666486466448488448444444846864886","84666448648668446444686446688864886664468684666486486864464444666844644644688466866446684848884846466846688664684","684686468666866644446648846488464666488848448886644684484684446484864446448648648686884484486466684448466464646644","8448486448884448684444888464684884644668686444444664668888646688846866868844866844486646686646688686864664448648664","6644866888648864484888666464688448888444848466484486866888646686466446866868444844848848668646664884668686844644644","88464488668468444888844886684886884888666884668666644446446444444444468846486448484886684686844486844666464688646684","448846868884468646486664484486864688464886686668668644864466488668644484866488886464846664448464886846848848666646468","6864486464868846884888468664484884446486884664444686646686686688664848886884886464868686844648866664886866868688684844","84488486486646486466666466846688484886868664468844848868486888468664864448644464684866686866648686884844668644846468464","446648884466646464688446448868844844468664686886648688884468446648468646864468448664646444668684444648466848648888688488"];
const int=(n:unknown,min:number,max:number):n is number =>
  Number.isSafeInteger(n) && (n as number)>=min && (n as number)<=max;
const object=(s:unknown):s is Record<string,unknown> =>
  !!s && typeof s==='object' && !Array.isArray(s);
const exact=(s:Record<string,unknown>,keys:string[]) =>
  Object.keys(s).length===keys.length && keys.every(k=>Object.prototype.hasOwnProperty.call(s,k));
const ids=(v:unknown,max:number):v is number[] =>
  Array.isArray(v) && v.length<=max+1 && v.every((x,i)=>int(x,0,max) &&
    (i===0 || x>v[i-1]));

function common(s:Record<string,unknown>,count:number){
  return count===100 && s.version===1 && int(s.level,1,count) &&
    (s.screen==='home'||s.screen==='game') && typeof s.stars==='string' &&
    /^[0-3]{100}$/.test(s.stars) && typeof s.sound==='boolean';
}

export function validTraffic(state:unknown,count:number):state is TrafficCheckpoint{
  if(!object(state)||!exact(state,['version','screen','level','stars','removed','lives','hints','heartAds','hintAds','sound'])||
    !common(state,count)||!ids(state.removed,47)||!int(state.lives,0,3)||
    !int(state.hints,0,3)||!int(state.heartAds,0,2)||!int(state.hintAds,0,2))return false;
  if(state.screen==='game')return state.removed.every(id=>id<trafficCounts[(state.level as number)-1]);
  return (state.removed.length===0 && state.lives===3 && state.hints===3 &&
     state.heartAds===0 && state.hintAds===0);
}

export function validBus(state:unknown,count:number):state is BusCheckpoint{
  if(!object(state)||!exact(state,['version','screen','level','stars','gone','stands','hearts','heartUsed','extra','wrong','sound'])||
    !common(state,count)||!ids(state.gone,119)||!int(state.hearts,0,3)||
    typeof state.heartUsed!=='boolean'||typeof state.extra!=='boolean'||
    !int(state.wrong,0,4)||!Array.isArray(state.stands)||
    state.wrong+state.hearts!==3+(state.heartUsed?1:0))return false;
  if(state.screen==='home')return state.gone.length===0&&state.stands.length===0&&
    state.hearts===3&&!state.heartUsed&&!state.extra&&state.wrong===0;
  const capacities=busCapacities[(state.level as number)-1];
  if(state.gone.some(id=>id>=capacities.length)||state.stands.length!==(state.extra?5:4))return false;
  const used=new Set<number>(state.gone);
  for(const stand of state.stands){
    if(stand===null)continue;
    if(!Array.isArray(stand)||stand.length!==2||!int(stand[0],0,119)||
      !int(stand[1],0,7)||stand[0]>=capacities.length||stand[1]>=Number(capacities[stand[0]])||used.has(stand[0]))return false;
    used.add(stand[0]);
  }
  return true;
}

export type BubbleCheckpoint = {
  version:1; screen:'home'|'game'; level:number; best:number[]; completed:number;
  cells:string; shots:number; next:number; removed:number; combo:number;
  lostLine:boolean; flight:[number,number]|null; haptic:boolean;
};

const bubbleKeys=['version','screen','level','best','completed','cells','shots','next','removed','combo','lostLine','flight','haptic'];
const bubbleInitialCount=[26,26,34,34,43,43,51,51];

export function validBubble(state:unknown,count:number):state is BubbleCheckpoint{
  if(count!==8||!state||typeof state!=='object'||Array.isArray(state))return false;
  const s=state as Record<string,unknown>;
  if(Object.keys(s).length!==bubbleKeys.length||!bubbleKeys.every(k=>Object.prototype.hasOwnProperty.call(s,k))||
    s.version!==1||(s.screen!=='home'&&s.screen!=='game')||!int(s.level,1,8)||
    !Array.isArray(s.best)||s.best.length!==8||!s.best.every(n=>int(n,0,1245)&&n%15===0)||
    !int(s.completed,0,255)||typeof s.cells!=='string'||s.cells.length>297||
    !int(s.shots,0,24+s.level)||!int(s.next,0,s.level<4?3:4)||
    !int(s.removed,0,83)||!int(s.combo,0,s.removed)||
    typeof s.lostLine!=='boolean'||typeof s.haptic!=='boolean')return false;
  if(s.screen==='home')return s.cells===''&&s.shots===0&&s.next===0&&s.removed===0&&s.combo===0&&!s.lostLine&&s.flight===null;
  if(!/^(?:[0-9a-z]{2}[0-4])*$/.test(s.cells))return false;
  const ids=new Set<number>();
  for(let i=0;i<s.cells.length;i+=3){
    const id=parseInt(s.cells.slice(i,i+2),36),color=Number(s.cells[i+2]);
    if(!int(id,0,98)||ids.has(id)||(Math.floor(id/9)%2===1&&id%9===8)||
      !int(color,0,s.level<4?3:4))return false;
    ids.add(id);
  }
  if(s.flight!==null){
    if(!Array.isArray(s.flight)||s.flight.length!==2||
      !s.flight.every(v=>typeof v==='number'&&Number.isFinite(v))||s.flight[0]<-1||s.flight[0]>1||
      s.flight[1]>=0||s.flight[1]<-1||Math.abs(Math.hypot(s.flight[0],s.flight[1])-1)>1e-6||
      s.lostLine||ids.size===0||s.shots>=24+s.level)return false;
  }
  const total=bubbleInitialCount[s.level-1]+24+s.level-s.shots;
  const represented=ids.size+s.removed+(s.flight===null?0:1);
  // A fully blocked landing consumes a shot without creating a cell.
  const validCount=represented===total||(s.flight===null&&s.lostLine&&represented===total-1);
  if(!validCount)return false;
  if(!s.lostLine&&[...ids].some(id=>Math.floor(id/9)===10))return false;
  return true;
}

export type PuppyCheckpoint = {
  version:1;level:number;screen:'menu'|'draw'|'lost';stars:number[];
  hint:boolean;usedHint:boolean;
};
export function validPuppy(state:unknown,count:number):state is PuppyCheckpoint{
  if(count!==24||!object(state)||!exact(state,['version','level','screen','stars','hint','usedHint']))return false;
  return state.version===1&&int(state.level,1,24)&&
    (state.screen==='menu'||state.screen==='draw'||state.screen==='lost')&&
    Array.isArray(state.stars)&&state.stars.length===24&&state.stars.every(n=>int(n,0,3))&&
    typeof state.hint==='boolean'&&typeof state.usedHint==='boolean'&&
    (!state.hint||state.usedHint)&&(state.screen!=='menu'||(!state.hint&&!state.usedHint));
}

export type Checkpoint = GlowCheckpoint | ArrowCheckpoint | ArrowbudCheckpoint | CandyCheckpoint | TrafficCheckpoint | BusCheckpoint | BubbleCheckpoint | PuppyCheckpoint;
// Immutable lengths of the 40 versioned offline boards (verified against levels.json in tests).
const arrowbudCounts = [10, 18, 24, 48, 66, 90, 119, 115, 171, 129, 167, 137, 120, 128, 156, 134, 172, 115, 130, 109, 277, 164, 262, 167, 181, 206, 288, 183, 248, 177, 209, 248, 295, 228, 245, 303, 305, 301, 283, 365];

type TestReward = {kind:'test-reward'; reason:'hint'|'restart'|'revive'};
type HostStateAck = {kind:'host-state-ack'; paused:boolean; hostMessageId:string};
type Session = {sessionId:string; gameId:string; protocol:string; count:number; testRewards?:boolean; lifecycleAck?:boolean};

// Data derived from Candy Pop's 100 original level configurations (tested against levels.json).
// [initial moves, color count, row-major original layout, goal caps, frost-goal index]
const candyRules:ReadonlyArray<readonly [number, number, string, readonly number[], number]> = [
  [26,4,"1111111111111111111111111111111111111111111111111",[15],-1],
  [26,4,"1111111111111111212111112111112121111111111111111",[5],0],
  [26,4,"1111111111111111111111111111111111111111111111111",[14],-1],
  [26,4,"1111111111111111212111110111112121111111111111111",[4],0],
  [26,4,"1110111111111111111111111111111111111111111110111",[15],-1],
  [26,4,"1111111111111111212111112111112121111111111111111",[5],0],
  [26,4,"0111110111111111111111111111111111111111110111110",[16],-1],
  [26,4,"0111110111111111212111112111112121111111111111111",[5],0],
  [26,5,"0011100011111011111111111111111111101111100011100",[16,11],-1],
  [26,5,"1111111111111111212111110111112121111111111111111",[4],0],
  [25,5,"1110111111111111111111111111111111111111111110111",[17],-1],
  [25,5,"1111111111211111222111222221112221111121111111111",[13,12],0],
  [25,5,"0111110111111111111111111111111111111111110111110",[17],-1],
  [25,5,"0111110111111111212111112111112121111111111111111",[5],0],
  [25,5,"0011100011211011121111222221111211101121100011100",[18,13],-1],
  [25,5,"1111111111111111212111110111112121111111111111111",[4],0],
  [25,5,"1110111111111111111111111111111111111111111110111",[19],-1],
  [25,5,"1111111111211111222111222221112221111121111111111",[13,13],0],
  [25,5,"0111110111111111111111111111111111111111110111110",[19],-1],
  [25,5,"0111110111111111212111112111112121111111111111111",[5],0],
  [24,5,"0011100011211011121111222221111211101121100011100",[20,14],-1],
  [24,5,"1111111111111111222111120211112221111111111111111",[8],0],
  [24,5,"1110111111111111111111111111111111111111111110111",[20],-1],
  [24,5,"1111111111211111222111222221112221111121111111111",[13,14],0],
  [24,5,"0111110111111111111111111111111111111111110111110",[21],-1],
  [24,5,"0111110111111111222111122211112221111111111111111",[9],0],
  [24,5,"0011100011211011121111222221111211101121100011100",[22,15],-1],
  [24,5,"1111111111111111222111120211112221111111111111111",[8],0],
  [24,5,"1110111111111111111111111111111111111111111110111",[22],-1],
  [24,5,"1111111111211111222111222221112221111121111111111",[13,16],0],
  [23,6,"0111110111111111111111111111111111111111110111110",[23],-1],
  [23,6,"0111110111111111222111122211112221111111111111111",[9],0],
  [23,6,"0011100011211011121111222221111211101121100011100",[23,16],-1],
  [23,6,"1111111111111111222111120211112221111111111111111",[8],0],
  [23,6,"1110111111111111111111111111111111111111111110111",[24],-1],
  [23,6,"1111111111211111223111223221113221111121111111111",[16,17],0],
  [23,6,"0111110111111111111111111111111111111111110111110",[25],-1],
  [23,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [23,6,"0011100011211011121111223221111211101121100011100",[25,17],-1],
  [23,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [22,6,"1110111111111111111111111111111111111111111110111",[26],-1],
  [22,6,"1111111111211111223111223221113221111121111111111",[16,18],0],
  [22,6,"0111110111111111111111111111111111111111110111110",[26],-1],
  [22,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [22,6,"0011100011211011121111223221111211101121100011100",[27,19],-1],
  [22,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [22,6,"1110111111111111111111111111111111111111111110111",[28],-1],
  [22,6,"1111111111211111223111223221113221111121111111111",[16,19],0],
  [22,6,"0111110111111111111111111111111111111111110111110",[28],-1],
  [22,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [21,6,"0011100011211011121111223221111211101121100011100",[29,20],-1],
  [21,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [21,6,"1110111111111111111111111111111111111111111110111",[29],-1],
  [21,6,"1111111111211111223111223221113221111121111111111",[16,20],0],
  [21,6,"0111110111111111111111111111111111111111110111110",[30],-1],
  [21,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [21,6,"0011100011211011121111223221111211101121100011100",[31,21],-1],
  [21,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [21,6,"1110111111111111111111111111111111111111111110111",[31],-1],
  [21,6,"1111111111211111223111223221113221111121111111111",[16,22],0],
  [20,6,"0111110111111111111111111111111111111111110111110",[32],-1],
  [20,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [20,6,"0011100011211011121111223221111211101121100011100",[32,22],-1],
  [20,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [20,6,"1110111111111111111111111111111111111111111110111",[33],-1],
  [20,6,"1111111111211111223111223221113221111121111111111",[16,23],0],
  [20,6,"0111110111111111111111111111111111111111110111110",[34],-1],
  [20,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [20,6,"0011100011211011121111223221111211101121100011100",[34,23],-1],
  [20,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [19,6,"1110111111111111111111111111111111111111111110111",[35],-1],
  [19,6,"1111111111211111223111223221113221111121111111111",[16,24],0],
  [19,6,"0111110111111111111111111111111111111111110111110",[35],-1],
  [19,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [19,6,"0011100011211011121111223221111211101121100011100",[36,25],-1],
  [19,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [19,6,"1110111111111111111111111111111111111111111110111",[37],-1],
  [19,6,"1111111111211111223111223221113221111121111111111",[16,25],0],
  [19,6,"0111110111111111111111111111111111111111110111110",[37],-1],
  [19,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [18,6,"0011100011211011121111223221111211101121100011100",[38,26],-1],
  [18,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [18,6,"1110111111111111111111111111111111111111111110111",[38],-1],
  [18,6,"1111111111211111223111223221113221111121111111111",[16,26],0],
  [18,6,"0111110111111111111111111111111111111111110111110",[39],-1],
  [18,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [18,6,"0011100011211011121111223221111211101121100011100",[40,27],-1],
  [18,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [18,6,"1110111111111111111111111111111111111111111110111",[40],-1],
  [18,6,"1111111111211111223111223221113221111121111111111",[16,28],0],
  [17,6,"0111110111111111111111111111111111111111110111110",[40],-1],
  [17,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [17,6,"0011100011211011121111223221111211101121100011100",[40,28],-1],
  [17,6,"1111111111111111223111120211113221111111111111111",[10],0],
  [17,6,"1110111111111111111111111111111111111111111110111",[40],-1],
  [17,6,"1111111111211111223111223221113221111121111111111",[16,29],0],
  [17,6,"0111110111111111111111111111111111111111110111110",[40],-1],
  [17,6,"0111110111111111223111123211113221111111111111111",[12],0],
  [17,6,"0011100011211011121111223221111211101121100011100",[40,29],-1],
  [17,6,"1111111111111111223111120211113221111111111111111",[10],0]
];
const candyCodes='012345ABCDEFGHIJKLMNOPQR';
function validCandy(state:any,count:number):state is CandyCheckpoint {
  const integer=(n:any,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  if(!state||count!==100||Object.keys(state).length!==10||state.version!==1||
     !['map','play','won','lost'].includes(state.screen)||
     !integer(state.level,1,count)||typeof state.stars!=='string'||!/^[0-3]{100}$/.test(state.stars)||
     !Array.isArray(state.scores)||state.scores.length!==count||
     !state.scores.every((n:any)=>integer(n,0,10000000))||
     !integer(state.score,0,10000000)||!integer(state.revives,0,1)||
     typeof state.board!=='string'||!Array.isArray(state.remaining))return false;
  if(state.screen==='map')return state.board===''&&state.remaining.length===0&&state.moves===0&&state.score===0&&state.revives===0;
  const [moveCap,colors,layout,goalCaps,frostGoal]=candyRules[state.level-1];
  if(!integer(state.moves,0,moveCap)||state.board.length!==49||!/^[0-5A-RxX_]{49}$/.test(state.board)||
     state.remaining.length!==goalCaps.length||
     !state.remaining.every((n:any,i:number)=>integer(n,0,goalCaps[i])))return false;
  let frost=0;
  for(let i=0;i<49;i++){
    const code=state.board[i],tile=Number(layout[i]);
    if(tile===0){if(code!=='_')return false;continue;}
    if(code==='_')return false;
    if(code==='x'||code==='X'){
      const layers=code==='x'?1:2;
      if(layers>tile-1)return false;
      frost+=layers;
    }else{
      const index=candyCodes.indexOf(code);
      if(index<0||index%6>=colors)return false;
    }
  }
  if(frostGoal>=0&&state.remaining[frostGoal]!==frost)return false;
  const won=state.remaining.every((n:number)=>n===0);
  if(state.screen==='won')return won&&state.scores[state.level-1]>=state.score&&Number(state.stars[state.level-1])>=1;
  return !won&&(state.screen==='lost'?state.moves===0:state.moves>0);
}

function valid(state: any, gameId:string, count: number): state is Checkpoint {
  if(gameId==='bubbles') return validBubble(state,count);
  if(gameId==='puppy-rescue') return validPuppy(state,count);
  if(gameId==='traffic') return validTraffic(state,count);
  if(gameId==='bus-jam') return validBus(state,count);
  if(gameId==='candy-pop') return validCandy(state,count);
  if (gameId === 'arrowbud') {
    const integer=(n:any,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
    if(!state||Object.keys(state).length!==15||count!==40||!integer(state.top,1,count)||!integer(state.level,1,count)||
       !Array.isArray(state.stars)||state.stars.length!==count||!state.stars.every((n:any)=>integer(n,0,3))||
       !['home','map','game'].includes(state.screen)||typeof state.removed!=='string'||
       !integer(state.hearts,0,3)||!integer(state.hints,0,3)||!integer(state.elapsed,0,86400000)||
       ![state.sfx,state.music,state.buzz,state.usedLife,state.usedHint].every(v=>typeof v==='boolean')||
       !Array.isArray(state.rotation)||state.rotation.length!==4||!state.rotation.every((n:any)=>Number.isFinite(n)&&Math.abs(n)<=1.001)||
       Math.abs(state.rotation.reduce((sum:number,n:number)=>sum+n*n,0)-1)>.01||
       !Number.isFinite(state.zoom)||state.zoom<.45||state.zoom>1.3) return false;
    if(state.screen!=='game') return state.removed==='';
    const cells=arrowbudCounts[state.level-1];
    return state.removed.length===Math.ceil(cells/4)&&/^[0-9a-f]+$/.test(state.removed)&&
      (!(cells%4)||parseInt(state.removed.at(-1),16)<(1<<(cells%4)));
  }
  if (gameId === 'arrow-escape') {
    const integer=(n:any,min:number,max:number) => Number.isSafeInteger(n)&&n>=min&&n<=max;
    return !!state && Object.keys(state).length===9 && integer(state.unlocked,1,count) &&
      Array.isArray(state.stars)&&state.stars.length===count&&state.stars.every((n:any)=>integer(n,0,3)) &&
      ['home','game'].includes(state.screen) && integer(state.level,1,state.unlocked) &&
      Array.isArray(state.removed)&&state.removed.length<=44&&new Set(state.removed).size===state.removed.length &&
      state.removed.every((n:any)=>integer(n,0,43)) &&
      integer(state.life,0,3)&&integer(state.hints,0,5)&&integer(state.restarts,0,2)&&typeof state.vibrate==='boolean';
  }
  if (gameId !== 'glow-grid') return false;
  return state && Object.keys(state).length === 4 &&
    [state.level,state.bits,state.moves,state.score].every(n => Number.isSafeInteger(n) && n >= 0) &&
    state.level < count && state.bits <= 511 && state.moves <= 1000000 && state.score <= count * 100;
}

export function receiver(session: Session) {
  let last = 0;
  let candyState:CandyCheckpoint|null=null;
  let trafficState:TrafficCheckpoint|null=null;
  let busState:BusCheckpoint|null=null;
  let puppyState:PuppyCheckpoint|null=null,puppyRewards=0;
  return (raw: string): 'ready' | 'failed' | TestReward | HostStateAck | Checkpoint | null => {
    if (typeof raw !== 'string' || raw.length > (session.gameId==='candy-pop'?2048:1024)) {return null;}
    let msg;
    try {msg = JSON.parse(raw);} catch {return null;}
    if (!msg || msg.gameId !== session.gameId || msg.sessionId !== session.sessionId ||
        msg.protocol !== session.protocol || msg.messageId !== String(last+1)) {return null;}
    if (!last && msg.type === 'GAME_READY') {last++; return 'ready';}
    if (msg.type === 'GAME_ERROR') {last++; return 'failed';}
    if(last&&session.lifecycleAck===true&&['traffic','bus-jam','bubbles','puppy-rescue'].includes(session.gameId)&&msg.type==='HOST_STATE_ACK'&&
       msg.payload&&Object.keys(msg.payload).length===2&&typeof msg.payload.paused==='boolean'&&
       typeof msg.payload.hostMessageId==='string'&&/^[1-9]\d{0,8}$/.test(msg.payload.hostMessageId)){
      last++;return {kind:'host-state-ack',paused:msg.payload.paused,hostMessageId:msg.payload.hostMessageId};
    }
    if (last && msg.type === 'CHECKPOINT_SAVE' && valid(msg.payload,session.gameId,session.count)) {
      last++;
      if(session.gameId==='candy-pop') candyState=msg.payload as CandyCheckpoint;
      if(session.gameId==='traffic') trafficState=msg.payload as TrafficCheckpoint;
      if(session.gameId==='bus-jam') busState=msg.payload as BusCheckpoint;
      if(session.gameId==='puppy-rescue'){
        puppyState=msg.payload as PuppyCheckpoint;
        if(puppyState.screen!=='lost') puppyRewards=0;
      }
      return msg.payload;
    }
    if(last&&msg.type==='TEST_REWARD_REQUEST'&&msg.payload&&Object.keys(msg.payload).length===1){
      const reason=msg.payload.reason;
      const arrowReward=['arrow-escape','arrowbud'].includes(session.gameId)&&['hint','restart','revive'].includes(reason);
      // Candy's explicit QA-only dialog is offered only after a verified lost board.
      // It is not an ad request, production ad entitlement or currency award.
      const candyReward=session.gameId==='candy-pop'&&session.testRewards===true&&
        reason==='revive'&&candyState?.screen==='lost'&&candyState.revives===0;
      const trafficReward=session.gameId==='traffic'&&session.testRewards===true&&trafficState?.screen==='game'&&
        ((reason==='revive'&&trafficState.lives===0&&trafficState.heartAds<2)||(reason==='hint'&&trafficState.hints===0&&trafficState.hintAds<2));
      const busReward=session.gameId==='bus-jam'&&session.testRewards===true&&busState?.screen==='game'&&
        reason==='revive'&&((busState.hearts===0&&!busState.heartUsed)||(!busState.extra&&busState.stands.every(v=>v!==null)));
      const puppyReward=session.gameId==='puppy-rescue'&&session.testRewards===true&&reason==='hint'&&
        puppyState?.screen==='lost'&&puppyRewards<2;
      if(puppyReward)puppyRewards++;
      if(arrowReward||candyReward||trafficReward||busReward||puppyReward){last++;return {kind:'test-reward',reason};}
    }
    return null;
  };
}

export async function restoreGame(db: ProfileDatabase, gameId:string, count:number) {
  await db.execute(`CREATE TABLE IF NOT EXISTS game_progress (
    owner TEXT NOT NULL, game TEXT NOT NULL, checkpoint TEXT NOT NULL,
    PRIMARY KEY(owner,game))`);
  await db.execute(`CREATE TRIGGER IF NOT EXISTS remove_game_progress AFTER DELETE ON profiles
    BEGIN DELETE FROM game_progress WHERE owner=OLD.id; END`);
  const {rows} = await db.execute(`SELECT game,checkpoint FROM game_progress
    JOIN profiles ON owner=profiles.id WHERE is_active=1`);
  const row = rows.find(item => item.game === gameId);
  if (!row) {return null;}
  const state = JSON.parse(String(row.checkpoint));
  if (!valid(state,gameId,count)) {throw new Error('Invalid checkpoint');}
  return state as Checkpoint;
}

export async function saveGame(db: ProfileDatabase, owner:string, gameId:string, state:Checkpoint) {
  await db.executeBatch([[
    `INSERT INTO game_progress SELECT id,?,? FROM profiles WHERE id=? AND is_active=1
     ON CONFLICT(owner,game) DO UPDATE SET checkpoint=excluded.checkpoint`,
    [gameId,JSON.stringify(state),owner],
  ]]);
}
