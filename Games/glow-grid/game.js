const el = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
function flip(bits, i) {
  return bits ^ (1 << i) ^ (i >= 3 ? 1 << (i-3) : 0) ^ (i < 6 ? 1 << (i+3) : 0)
    ^ (i%3 ? 1 << (i-1) : 0) ^ (i%3 < 2 ? 1 << (i+1) : 0);
}
function fresh(level, score) {
  return {level, score, moves:0, bits:levels[level].reduce(flip,511)};
}
let state = config.saved || fresh(0,0);
const tiles = Array.from({length:9}, (_,i) => {
  const tile = document.createElement('button');
  el('board').append(tile);
  tile.onclick = () => {
    if (sdk.paused || state.bits === 511) return;
    state.moves++;
    state.bits = flip(state.bits,i);
    if (state.bits === 511) state.score += Math.max(10,110 - 10 * state.moves);
    commit();
  };
  return tile;
});
function draw() {
  const {level, score, bits, moves} = state;
  const won = bits === 511;
  el('level').textContent = 'Level ' + (level+1) + ' / ' + levels.length;
  el('score').textContent = '✦ ' + score + ' pts';
  el('moves').textContent = moves + (moves === 1 ? ' move' : ' moves');
  el('track').replaceChildren(...levels.map((_,i) => {
    const mark = document.createElement('i');
    if (i < level + Number(won)) mark.className = 'done';
    return mark;
  }));
  tiles.forEach((tile,i) => {
    const on = !!(bits & (1 << i));
    tile.className = on ? 'on' : '';
    tile.textContent = on ? '✦' : '○';
    tile.setAttribute('aria-label','Tile ' + (i+1) + (on ? ' lit' : ' dark'));
  });
  if (won) {
    const last = level === levels.length-1;
    dialog.querySelector('h2').textContent = last ? 'All grids lit!' : 'Level complete';
    el('result').textContent = el('moves').textContent + ' · ' + score + ' total points';
    el('next').textContent = last ? 'Play again' : 'Next level';
    dialog.showModal();
  }
}
function commit() { draw(); sdk.save(state); }
dialog.oncancel = event => event.preventDefault();
el('next').onclick = () => {
  if (sdk.paused || state.bits !== 511) return;
  dialog.close();
  state = state.level + 1 === levels.length ? fresh(0,0) : fresh(state.level+1,state.score);
  commit();
};
el('reset').onclick = () => {
  if (sdk.paused || state.bits === 511) return;
  state = fresh(state.level,state.score);
  commit();
};
draw();
const sdk = window.IQPlayBox(config,{pause(value){document.body.inert = value;}});
