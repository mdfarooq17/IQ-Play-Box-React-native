'use strict';
window.IQPlayBox = function connect(config, game) {
  const {sessionId, gameId, protocol} = config;
  let sent = 0, received = 0, paused = true, pendingSave = null, reward = null;
  function send(type, payload = {}) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      sessionId, gameId, protocol, type, messageId: String(++sent), payload
    }));
  }
  function receive(event) {
    if (typeof event.data !== 'string' || event.data.length > 2048) return;
    let m;
    try { m = JSON.parse(event.data); } catch { return; }
    if (!m || m.sessionId !== sessionId || m.gameId !== gameId || m.protocol !== protocol ||
        m.messageId !== String(received + 1) ||
        !['HOST_PAUSE','HOST_RESUME','HOST_TEST_REWARD'].includes(m.type)) return;
    received++;
    if (m.type === 'HOST_TEST_REWARD') {
      const cb=reward; reward=null;
      if (cb) cb(m.payload?.approved===true);
      return;
    }
    paused = m.type === 'HOST_PAUSE';
    game.pause(paused);
    if (!paused && pendingSave) {send('CHECKPOINT_SAVE',pendingSave);pendingSave=null;}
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
