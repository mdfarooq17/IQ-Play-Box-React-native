import React,{useLayoutEffect,useEffect,useRef,useState} from 'react';
import Phaser from 'phaser';
import {CandyMatchScene,BoardCheckpoint} from './CandyMatchScene';
import {CANDY_DEFS,LEVELS,LevelGoal} from './gameConfig';
import './styles.css';

interface CandyCheckpoint extends BoardCheckpoint {
  version:1; screen:'map'|'play'|'won'|'lost'; level:number; stars:string; scores:number[]; revives:0|1;
}
interface HostConfig { sessionId:string; gameId:string; protocol:string; count:number; saved:CandyCheckpoint|null; testRewards?:boolean; }
interface Bridge {save(value:CandyCheckpoint):void; requestTestReward(reason:'revive',cb:(approved:boolean)=>void):void; readonly paused:boolean;}
declare global { interface Window { __IQ_CANDY_CONFIG__:HostConfig; IQPlayBox(config:HostConfig,game:{pause(value:boolean):void}):Bridge; } }
const cfg=window.__IQ_CANDY_CONFIG__;
const initial: CandyCheckpoint=cfg.saved??{version:1,screen:'map',level:1,stars:'0'.repeat(100),scores:Array(100).fill(0),board:'',remaining:[],moves:0,score:0,revives:0};
const starText=(n:number)=>'★'.repeat(n)+'☆'.repeat(3-n);

export const CandyMatchGame:React.FC=()=>{
  const [state,setState]=useState(initial);
  const stateRef=useRef(initial);
  const [attempt,setAttempt]=useState(0);
  const [paused,setPaused]=useState(true);
  const [goals,setGoals]=useState<LevelGoal[]>([]);
  const [moves,setMoves]=useState(initial.moves);
  const [score,setScore]=useState(initial.score);
  const container=useRef<HTMLDivElement>(null);
  const game=useRef<Phaser.Game|null>(null);
  const sdk=useRef<Bridge|null>(null);
  const pausedRef=useRef(true);
  const [rewardPending,setRewardPending]=useState(false);
  const [ready,setReady]=useState(false);
  const outcome=state.screen==='won'||state.screen==='lost';
  function persist(next:CandyCheckpoint){
    stateRef.current=next; setState(next); sdk.current?.save(next);
  }
  function showMap() {
    if(pausedRef.current)return;
    setRewardPending(false);persist({...stateRef.current,screen:'map',board:'',remaining:[],moves:0,score:0,revives:0});
  }
  function begin(level:number) {
    if(pausedRef.current||level<1||level>LEVELS.length)return;
    const current=LEVELS[level-1];
    // Don't save an unsettled board. The scene emits its first stable state immediately.
    const next:CandyCheckpoint={...stateRef.current,screen:'play',level,board:'',remaining:[],moves:current.moves,score:0,revives:0};
    setRewardPending(false);stateRef.current=next;setState(next);setMoves(current.moves);setGoals(current.goals.map(g=>({...g})));setScore(0);
    setAttempt(n=>n+1);
  }
  function requestRevive() {
    const previous=stateRef.current;
    if(!cfg.testRewards||pausedRef.current||previous.screen!=='lost'||previous.revives||rewardPending)return;
    setRewardPending(true);
    sdk.current?.requestTestReward('revive',approved=>{
      setRewardPending(false);
      if(!approved||stateRef.current!==previous)return;
      // Test-only explicit host response; no real advertisements or currency grants.
      persist({...previous,screen:'play',moves:5,revives:1});
      setAttempt(n=>n+1);
    });
  }
  // Host owns entitlement, session time, persistence, ads and native pause/resume.
  useLayoutEffect(()=>{
    document.body.inert=true;
    sdk.current=window.IQPlayBox(cfg,{pause(value){
      pausedRef.current=value;document.body.inert=value;setPaused(value);
      const scene=game.current?.scene.getScene('CandyMatchScene');
      if(scene){if(value)scene.scene.pause();else scene.scene.resume();}
    }});
    sdk.current.save(stateRef.current);
    return ()=>{document.body.inert=false;};
  },[]);
  useEffect(()=>{
    if(state.screen==='map'||!container.current)return;
    const current=LEVELS[state.level-1];
    let active=true;
    const saved=stateRef.current;
    setReady(false);
    setMoves(saved.moves);setGoals(current.goals.map((g,i)=>({...g,count:saved.remaining[i]??g.count})));setScore(saved.score);
    const instance=new Phaser.Game({
      type:Phaser.CANVAS, parent:container.current,width:364,height:364,
      transparent:true, audio:{noAudio:true}, input:{touch:{capture:true}},
      scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH,width:364,height:364},
      scene:[],
      callbacks:{postBoot(phaser){
        if(!active)return;
        phaser.scene.add('CandyMatchScene',CandyMatchScene,true,{
          level:current,restored:saved.board?saved:undefined,
          callbacks:{
            onUpdate(data:{moves:number; goals:LevelGoal[]; score:number}){if(active){setMoves(data.moves);setGoals(data.goals);setScore(data.score);}},
            onSettled(board:BoardCheckpoint){
              if(!active)return;
              const old=stateRef.current;
              // Atomically record results with the settled board before the win/loss UI.
              const won=board.remaining.every(n=>n===0);
              const lost=!won&&board.moves===0;
              const stars=old.stars.split('');const scores=old.scores.slice();
              if(won){stars[current.id-1]=String(Math.max(Number(stars[current.id-1]),board.moves>=8?3:board.moves>=3?2:1));scores[current.id-1]=Math.max(scores[current.id-1],board.score);}
              persist({...old,...board,screen:won?'won':lost?'lost':'play',stars:stars.join(''),scores});
              setReady(true);
              if(pausedRef.current)phaser.scene.pause('CandyMatchScene');
            },
            onLevelComplete(){}, onLevelFail(){},
          },
        });
      }},
    });
    game.current=instance;
    return ()=>{active=false;instance.destroy(true);game.current=null;};
  },[state.screen==='map',state.level,attempt]);
  const level=LEVELS[state.level-1];
  return <main className={'candy-wrapper '+(state.screen==='map'?'map-view':'play-view')} aria-busy={!ready&&state.screen!=='map'}>
    <header className="candy-top-bar">
      {state.screen==='map'?<span className="brand-badge">IQ PLAY BOX</span>:<button className="back-btn" onClick={showMap}>‹ Levels</button>}
      <strong className="game-title">Candy Pop</strong>
      <span className="timer-pill">{state.screen==='map'?'100 Levels':'Level '+level.id}</span>
    </header>
    {state.screen==='map'?<div className="level-map">
      <div className="sugar-title"><span className="candy-jewel" aria-hidden="true">✦</span><div><h1>Sweet adventure!</h1><p>Match candies. Clear the frosting.</p></div></div>
      <p className="map-subtitle">100 original levels · Choose any level</p>
      {Array.from({length:10},(_,chapter)=><section className="chapter" key={chapter}><h2>{LEVELS[chapter*10].name.split(' #')[0]}</h2><div className="level-grid">
      {LEVELS.slice(chapter*10,chapter*10+10).map(lvl=><button key={lvl.id} className={'level-node '+(Number(state.stars[lvl.id-1])>0?'completed':'')} aria-label={'Level '+lvl.id} onClick={()=>begin(lvl.id)}>
      <span className="lvl-num">{lvl.id}</span><span className="lvl-stars">{starText(Number(state.stars[lvl.id-1]))}</span></button>)}
      </div></section>)}
    </div>:<>
      <div className="level-banner"><span>{level.name}</span></div>
      <div className="candy-hud"><div className="hud-box"><span>Moves</span><strong id="moves" role="status" aria-label={'Moves left: '+moves}>{moves}</strong></div>
        <div className="hud-box goals-box"><span>Target</span><div className="goals-row">{goals.map((g,i)=><span key={i} className="goal-chip" aria-label={g.label+': '+g.count}><i className="goal-dot" style={{background:g.type==='frosting'?'#dbeafe':'#'+CANDY_DEFS[g.color??0].base.toString(16).padStart(6,'0')}}/>{g.count}</span>)}</div></div>
        <div className="hud-box"><span>Score</span><strong id="score">{score}</strong></div></div>
      <div className="board-zone"><div ref={container} className="candy-canvas-container"/>{!ready&&<div className="board-load">Preparing your board…</div>}</div>
      <p className="play-tip">Swipe or tap two neighboring candies to match 3.</p>
    </>}
    {outcome&&<div className="candy-overlay" role="dialog" aria-modal="true" aria-label={state.screen==='won'?'Sweet victory':'Out of moves'}>
      <div className="result-card"><h2>{state.screen==='won'?'Sweet victory!':'Out of moves!'}</h2>
        {state.screen==='won'&&<div className="stars">{starText(state.moves>=8?3:state.moves>=3?2:1)}</div>}
        <p>Score <b>{state.score}</b></p><div className="overlay-btns"><button onClick={showMap} className="btn-secondary">Levels</button>
          {state.screen==='won'&&state.level<100?<button onClick={()=>begin(state.level+1)}>Next level →</button>:<button onClick={()=>begin(state.level)}>Try again</button>}
        </div>
        {state.screen==='lost'&&cfg.testRewards&&!state.revives&&<button className="btn-preview" disabled={rewardPending} onClick={requestRevive}>{rewardPending?'Waiting for host…':'Preview reward: +5 moves'}</button>}
      </div>
    </div>}
    {paused&&<div className="sr-only" role="status">Paused</div>}
  </main>;
};
