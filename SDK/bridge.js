'use strict';
window.IQPlayBox = function connect(config, game) {
  const {sessionId, gameId, protocol} = config;
  let sent = 0, received = 0, paused = true, pendingSave = null, reward = null, lastLifecycle = null;
  function send(type, payload = {}) {
    const raw=JSON.stringify({sessionId, gameId, protocol, type, messageId:String(++sent), payload});
    window.ReactNativeWebView.postMessage(raw);
    return raw;
  }
  function receive(event) {
    if (typeof event.data !== 'string' || event.data.length > 2048) return;
    let m;
    try { m = JSON.parse(event.data); } catch { return; }
    if (!m || m.sessionId !== sessionId || m.gameId !== gameId || m.protocol !== protocol ||
        !['HOST_PAUSE','HOST_RESUME','HOST_TEST_REWARD'].includes(m.type)) return;
    if(config.lifecycleAck===true&&lastLifecycle&&m.messageId===String(received)&&
       m.messageId===lastLifecycle.hostMessageId&&m.type===lastLifecycle.type){
      // Replay the exact previous ACK (and initial pending save) on duplicate
      // host delivery. Do not reapply game lifecycle or allocate new IDs.
      for(const raw of lastLifecycle.replies)window.ReactNativeWebView.postMessage(raw);
      return;
    }
    if(m.messageId!==String(received+1))return;
    received++;
    if (m.type === 'HOST_TEST_REWARD') {
      const cb=reward; reward=null;
      if (cb) cb(m.payload?.approved===true);
      return;
    }
    paused = m.type === 'HOST_PAUSE';
    game.pause(paused);
    const replies=[];
    if(config.lifecycleAck===true)replies.push(send('HOST_STATE_ACK',{paused,hostMessageId:m.messageId}));
    if (!paused && pendingSave) {replies.push(send('CHECKPOINT_SAVE',pendingSave));pendingSave=null;}
    if(config.lifecycleAck===true)lastLifecycle={hostMessageId:m.messageId,type:m.type,replies};
  }
  document.addEventListener('message', receive);
  window.addEventListener('message', receive);
  window.addEventListener('error', () => send('GAME_ERROR'));
  send('GAME_READY');
  return {
    save(state) { if (!paused) send('CHECKPOINT_SAVE', state); else pendingSave=state; },
    requestTestReward(reason,cb) {
      if (paused || reward || !['hint','restart','revive'].includes(reason) || typeof cb !== 'function') return;
      reward=cb;send('TEST_REWARD_REQUEST',{reason});
    },
    get paused() { return paused; }
  };
};
