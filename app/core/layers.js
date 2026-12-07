


(function(core){
'use strict';
const { store } = core;










const LAYERS = ['base', 'preset', 'card', 'lore', 'life', 'chat', 'regex-prompt', 'regex-display'];
function layers(){
  const card = store.card || null, ext = (card && card.extensions) || {}, modu = ext.modu || {}, f = store.cardFolder || {};
  const regex = [].concat(ext.regex_scripts || []), fRegex = [].concat(f.regex || []);
  const regexFor = place => {
    const mine = fRegex.filter(r => (r.placement || 'display') === place);
    if (mine.length) return { source: 'card-folder', name: mine.map(r => r.name || '').filter(Boolean).join(', ') || 'regex' };
    
    const ok = regex.filter(r => r && !r.disabled && (place === 'prompt' ? r.promptOnly || !r.markdownOnly : r.markdownOnly || !r.promptOnly));
    return ok.length ? { source: 'hers', name: ok.map(r => r.scriptName || '').filter(Boolean).join(', ') || 'regex' } : { source: 'default', name: 'Modu default' };
  };
  const lore = (card && card.character_book) || (modu.lore && modu.lore.length);
  return [
    { layer: 'base', source: 'modu', name: 'Modu base' },
    f.preset ? { layer: 'preset', source: 'card-folder', name: f.preset.name || 'preset' } : modu.preset ? { layer: 'preset', source: 'hers', name: modu.preset.name || 'preset' } : { layer: 'preset', source: 'default', name: 'Modu default' },
    card ? { layer: 'card', source: 'hers', name: card.name || store.name || '' } : { layer: 'card', source: 'default', name: store.name || '' },
    f.lore && f.lore.length ? { layer: 'lore', source: 'card-folder', name: f.lore.map(b => b.name || '').join(', ') } : lore ? { layer: 'lore', source: 'hers', name: (card.character_book && card.character_book.name) || 'lore' } : { layer: 'lore', source: 'default', name: 'Modu default' },
    { layer: 'life', source: 'modu', name: 'Modu' },
    { layer: 'chat', source: 'modu', name: 'chat.jsonl' },
    Object.assign({ layer: 'regex-prompt' }, regexFor('prompt')),
    Object.assign({ layer: 'regex-display' }, regexFor('display')),
  ];
}

Object.assign(core, { LAYERS, layers });
})(globalThis[Symbol.for('modu.core')]);
