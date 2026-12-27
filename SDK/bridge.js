'use strict';
window.IQPlayBox = function connect(config, game) {
  const {sessionId, gameId, protocol} = config;
  let sent = 0, received = 0, paused = true;
  function send(type, payload = {}) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      sessionId, gameId, protocol, type, messageId: String(++sent), payload
    }));
  }
  function receive(event) {
    if (typeof event.data !== 'string' || event.data.length > 1024) return;
    let m;
    try { m = JSON.parse(event.data); } catch { return; }
    if (!m || m.sessionId !== sessionId || m.gameId !== gameId || m.protocol !== protocol ||
        m.messageId !== String(received + 1) || !['HOST_PAUSE','HOST_RESUME'].includes(m.type)) return;
    received++;
    paused = m.type === 'HOST_PAUSE';
    game.pause(paused);
  }
  document.addEventListener('message', receive);
  window.addEventListener('message', receive);
  window.addEventListener('error', () => send('GAME_ERROR'));
  send('GAME_READY');
  return {
    save(state) { if (!paused) send('CHECKPOINT_SAVE', state); },
    get paused() { return paused; }
  };
};
