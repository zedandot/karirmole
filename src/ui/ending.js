import { rating, rupiah } from '../engine/state.js';
import { $, esc } from './dom.js';

export function renderEnding(s) {
  $('end-title').textContent = s.ending?.title || 'Karir Selesai';
  $('end-text').textContent = s.ending?.text || '';
  const wr = s.counters.games ? Math.round((s.counters.wins / s.counters.games) * 100) : 0;
  $('end-summary').innerHTML = [
    ['IGN', s.player.ign],
    ['Umur Akhir', `${s.player.umur} thn`],
    ['Overall', rating(s)],
    ['Match', `${s.counters.wins}W / ${s.counters.games - s.counters.wins}L (${wr}%)`],
    ['MVP', s.counters.mvp],
    ['Saldo', rupiah(s.uang)],
  ].map(([k, v]) => `<div class="end-stat"><span>${k}</span><b>${esc(v)}</b></div>`).join('');

  $('end-trophies').innerHTML = s.trophies.length
    ? s.trophies.map(t => `<span class="trophy-item">${esc(t)}</span>`).join('')
    : '<span class="muted">Tanpa trofi, tetapi ceritanya nyata.</span>';
}
