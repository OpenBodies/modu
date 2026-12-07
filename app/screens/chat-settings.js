




const herProfile = () => M.herProfile ? M.herProfile() : { name:'', avatar:'', pronouns:'' };
const HER_PRON = () => [['she/her', T('settings.pronoun.she')], ['he/him', T('settings.pronoun.he')], ['they/them', T('settings.pronoun.they')]];
const CHAT_BG = () => [['', T('chat.set.bg.default')], ['photo', T('chat.set.bg.photo')]];


const archiveApp = () => { const a = window.ModuApps && ModuApps.get('archive'); return a && a.status === 'ready' ? a : null; };
function openArchive(part){
  const a = archiveApp(); if (!a) return;
  closeSheet(); if (a.api && a.api.focus) a.api.focus(part);
  go('app:archive', { contact: M.currentId });
}
function chatSettings(){
  const me = herProfile(), arc = !!archiveApp(), av =(url, id) => `<span class="av sm" ${id}${url ? ` style="background-image:url('${esc(url)}')"` : ''}></span>`;
  sheet(`<h3>${esc(T('chat.set.title'))}</h3><div class="opts chatset">
    <button id="csHis"><span></span><span class="val">${av(S.avatarURL, 'data-av')} ›</span></button>
    <button id="csArchive"${arc ? '' : ' hidden'}><span></span><span class="val">›</span></button>
    <button id="csMine"><span>${esc(T('chat.set.mine'))}</span><span class="val">${av(me.avatar, 'data-herav')} ›</span></button>
    <button id="csName"><span>${esc(T('chat.set.name'))}</span><span class="val"><span class="cs-honor" id="csNameHonor" hidden></span><span id="csNameV"></span> ›</span></button>
    <button id="csAbout"${arc ? '' : ' hidden'}><span>${esc(T('chat.set.about'))}</span><span class="val"><span id="csAboutV"></span> ›</span></button>
    <button id="csHonor"${'honors' in M ? '' : ' hidden'}><span>${esc(T('honor.title'))}</span><span class="val"><span id="csHonorV"></span> ›</span></button>
    <button id="csPron"><span>${esc(T('chat.set.pron'))}</span><span class="val">${esc(label(HER_PRON(), me.pronouns || 'she/her'))} ›</span></button>
    <button id="csBg"><span>${esc(T('chat.set.bg'))}</span><span class="val">${esc(look.chatBg ? T('chat.set.bg.custom') : T('chat.set.bg.default'))} ›</span></button>
    </div><button class="btn2" data-close>${esc(T('ok'))}</button>`, el => {
    el.querySelector('#csHis span').textContent = T('chat.set.his', { name: S.name });
    el.querySelector('#csNameV').textContent = me.name || T('chat.set.name.none');
    el.querySelector('#csArchive span').textContent = T('chat.set.archive', { name: S.name });
    el.querySelector('#csArchive').onclick = () => openArchive('who');
    el.querySelector('#csAbout').onclick = () => openArchive('me');
    
    const arcApi = archiveApp() && archiveApp().api;
    if (arcApi && arcApi.noteFor) Promise.resolve(arcApi.noteFor(M.currentId)).then(n => { const v = el.querySelector('#csAboutV'); if (v) v.textContent = T(n ? 'chat.set.about.some' : 'chat.set.about.none'); }, () => {});
    el.querySelector('#csHis').onclick = () => { closeSheet(); $('avatarFile').click(); };
    el.querySelector('#csMine').onclick = () => { closeSheet(); $('herAvatarFile').click(); };
    el.querySelector('#csName').onclick = () => herNameSheet();
    el.querySelector('#csHonor').onclick = () => honorSheet();
    honorRows(el);   
    el.querySelector('#csPron').onclick = () => choose(T('chat.set.pron'), HER_PRON(), me.pronouns || 'she/her', v => saveHer({ pronouns: v }, 'chat.set.saved'));
    el.querySelector('#csBg').onclick = () => choose(T('chat.set.bg'), CHAT_BG(), look.chatBg ? 'photo' : '', v => {
      if (v === 'photo') $('chatBgFile').click(); else { look.chatBg = ''; saveLook(); chatSettings(); }
    });
  });
}
async function saveHer(patch, said){
  try { await M.setHerProfile(patch); toast(T(said)); } catch(e){ toast(T('chat.set.fail')); }
  chatSettings();
}
function herNameSheet(){
  const me = herProfile();
  sheet(`<h3>${esc(T('chat.set.name'))}</h3><p></p><input type="text" id="herName" maxlength="30" value="${esc(me.name)}" placeholder="${esc(T('chat.set.name.placeholder'))}"><button class="btn" id="herNameOk">${esc(T('save'))}</button><button class="btn2" data-close>${esc(T('cancel'))}</button>`, el => {
    el.querySelector('p').textContent = T('chat.set.name.hint', { name: S.name });
    const inp = el.querySelector('#herName'), ok = () => saveHer({ name: inp.value.trim() }, 'chat.set.saved');
    el.querySelector('#herNameOk').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) ok(); };
  });
}


function shrinkPicture(f, max, square){
  return new Promise((res, rej) => {
    const img = new Image(); img.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      if (square){ const s = Math.min(img.width, img.height); c.width = c.height = Math.min(max, s); g.drawImage(img, (img.width - s) / 2, (img.height - s) * 0.22, s, s, 0, 0, c.width, c.height); }
      else { const k = Math.min(1, max / Math.max(img.width, img.height)); c.width = img.width * k; c.height = img.height * k; g.drawImage(img, 0, 0, c.width, c.height); }
      URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', .82));
    }; img.onerror = () => { URL.revokeObjectURL(img.src); rej(new Error('picture')); }; img.src = URL.createObjectURL(f);
  });
}
$('herAvatarFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await saveHer({ avatar: await shrinkPicture(f, 240, true) }, 'chat.set.done'); } catch { toast(T('chat.set.fail')); } };
$('chatBgFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { look.chatBg = await shrinkPicture(f, 1200, false); saveLook(); toast(T('chat.set.done')); } catch { toast(T('chat.set.fail')); }
};
for (const el of [document.querySelector('#s-chat .bar .av'), document.querySelector('#s-chat .bar .whobox')]) if (el){ el.style.cursor = 'pointer'; el.addEventListener('click', () => chatSettings()); }

