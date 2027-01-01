import {configurePin,lockJournal,phoneProtection,unlockJournal} from './vault.js';

const byId=id=>document.getElementById(id);
const phone=/iPhone|Android.*Mobile/i.test(navigator.userAgent) &&
  (navigator.maxTouchPoints>0 || 'ontouchstart' in window);
const delayKey='finance.lock.delay';

export function setupPhoneLock({hideJournal,restore,signOut}) {
  const panel=byId('phone-lock');
  const settings=byId('pin-settings');
  const old=byId('pin-old'), next=byId('pin-new'), repeat=byId('pin-repeat');
  const feedback=byId('pin-feedback');
  const delay=byId('lock-delay');
  const screen=byId('unlock-screen');
  const unlockForm=byId('unlock-form');
  const pin=byId('unlock-pin');
  const error=byId('unlock-feedback');
  let active=false, ready=false, busy=false, hiddenAt, timer, sequence=0;
  delay.value=localStorage.getItem(delayKey) ?? '60';
  if (!delay.value) delay.value='60';
  delay.onchange=()=>localStorage.setItem(delayKey,delay.value);
  for (const field of [pin,old,next,repeat]) {
    field.oninput=()=>{field.value=field.value.replace(/\D/g,'').slice(0,6);};
  }

  function message(node,text,failed=false) {
    node.dataset.error=String(failed);
    node.textContent=text;
  }

  function problem(node,cause) {
    const hint = cause.message==='cooldown' ? 'Пять ошибок. Подождите минуту и попробуйте снова.'
      : cause.message==='pin' ? 'Неверный PIN-код.'
      : 'Не удалось открыть хранилище. Повторите попытку.';
    message(node,hint,true);
  }

  function edit(mode) {
    settings.reset();
    message(feedback,'');
    byId('lock-actions').hidden=!active || Boolean(mode);
    settings.hidden=active && !mode;
    old.parentElement.hidden=old.disabled=!active;
    next.parentElement.hidden=next.disabled=repeat.parentElement.hidden=repeat.disabled=mode==='off';
    byId('pin-cancel').hidden=!active;
    byId('pin-save').textContent=mode==='off' ? 'Подтвердить отключение' : active ? 'Сохранить PIN-код' : 'Включить блокировку';
    byId('pin-note').textContent=mode==='off' ? 'Введите текущий PIN-код, чтобы убрать блокировку на этом телефоне.'
      : active ? 'Блокировка включена на этом телефоне. Для разблокировки без сети нужен действующий сеанс.'
      : 'Выберите 6 цифр для этого телефона. Запомните PIN-код. Без него не получится восстановить неотправленные записи.';
    if (mode) old.focus();
  }
  byId('pin-change').onclick=()=>edit('change');
  byId('pin-disable').onclick=()=>edit('off');
  byId('pin-cancel').onclick=()=>edit();
  panel.ontoggle=()=>{ if (!panel.open) edit(); };
  settings.onsubmit=async event=>{
    event.preventDefault();
    if (busy || !phone || !ready || !screen.hidden) return;
    if (!next.disabled && next.value!==repeat.value) {
      message(feedback,'PIN-коды не совпадают.',true);
      repeat.select();
      return;
    }
    const current=sequence;
    const value=next.disabled ? '' : next.value;
    const previous=old.value;
    settings.reset();
    busy=true;
    byId('pin-save').disabled=byId('pin-cancel').disabled=true;
    message(feedback,'Обновляем защиту записей…');
    try {
      await configurePin(previous,value);
      if (current!==sequence) return;
      active=Boolean(value);
      edit();
      if (active && document.hidden) conceal();
      message(feedback,active ? 'PIN-код сохранён на этом телефоне.' : 'Блокировка отключена.');
    } catch (cause) {
      problem(feedback,cause);
    } finally {
      busy=false;
      byId('pin-save').disabled=byId('pin-cancel').disabled=false;
    }
  };

  function showLock() {
    if (!active) return;
    sequence++;
    hideJournal();
    lockJournal();
    ready=false;
    panel.open=false;
    settings.reset();
    pin.value='';
    message(error,'');
    screen.hidden=false;
    window.scrollTo(0,0);
    if (!document.hidden) pin.focus({preventScroll:true});
  }
  byId('lock-now').onclick=showLock;
  byId('unlock-exit').onclick=signOut;
  unlockForm.onsubmit=async event=>{
    event.preventDefault();
    if (busy || screen.hidden) return;
    const current=sequence;
    const value=pin.value;
    pin.value='';
    busy=unlockForm.querySelector('button').disabled=true;
    message(error,'Проверяем…');
    try {
      await unlockJournal(value);
      if (current!==sequence || document.hidden) { lockJournal(); message(error,''); return; }
      ready=true;
      await restore();
    } catch (cause) {
      problem(error,cause);
      pin.focus();
    } finally { busy=unlockForm.querySelector('button').disabled=false; }
  };

  function conceal() {
    if (!active || hiddenAt!==undefined) return;
    document.documentElement.classList.add('privacy-cover');
    hiddenAt=Date.now();
    const ms=Number(delay.value)*1000;
    if (!ready) return;
    if (!ms) showLock();
    else timer=setTimeout(()=>{if (document.hidden && ready) showLock();},ms);
  }
  function resume() {
    if (document.hidden) return;
    clearTimeout(timer);
    if (hiddenAt!==undefined && ready && Date.now()-hiddenAt>=Number(delay.value)*1000) showLock();
    hiddenAt=undefined;
    document.documentElement.classList.remove('privacy-cover');
  }
  document.addEventListener('visibilitychange',()=>document.hidden ? conceal() : resume());
  window.addEventListener('pagehide',conceal);
  window.addEventListener('pageshow',resume);
  window.addEventListener('storage',event=>{
    if (event.key==='finance.lock.change') {
      hideJournal();
      lockJournal();
      location.reload();
    }
  });

  return {
    async prepare(hasAccount) {
      const current=sequence;
      const lock=await phoneProtection();
      if (current!==sequence) return false;
      panel.hidden=!phone;
      active=Boolean(lock);
      byId('unlock-exit').hidden=!hasAccount;
      if (active && !ready) {
        if (screen.hidden) showLock();
        return false;
      }
      if (active && document.hidden) {
        showLock();
        return false;
      }
      ready=true;
      edit();
      screen.hidden=true;
      return true;
    },
    reset() {
      sequence++;
      clearTimeout(timer);
      active=ready=false;
      hiddenAt=undefined;
      document.documentElement.classList.remove('privacy-cover');
      screen.hidden=true;
      panel.open=false;
      settings.reset();
      pin.value='';
      lockJournal();
    },
  };
}
