import {authorizeDeviceChange,configurePin,lockJournal,phoneProtection,unlockJournal,unlockWithDevice} from './vault.js';

const byId=id=>document.getElementById(id);
const phone=/iPhone|Android.*Mobile/i.test(navigator.userAgent) &&
  (navigator.maxTouchPoints>0 || 'ontouchstart' in window);
const delayKey='finance.lock.delay';
const iphone=/iPhone/i.test(navigator.userAgent);
const deviceLabel=iphone ? 'Face ID, Touch ID или код iPhone' : 'Биометрия или код телефона';
const random=()=>crypto.getRandomValues(new Uint8Array(32));
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const decode=id=>Uint8Array.from(atob(id.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));

async function supportsDevice() {
  if (!phone || !window.isSecureContext || !window.PublicKeyCredential || !navigator.credentials?.create ||
      !navigator.credentials?.get || /^[\d.]+$/.test(location.hostname)) return false;
  try {
    const caps=await PublicKeyCredential.getClientCapabilities?.();
    return caps?.['extension:prf']!==false && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch { return false; }
}

async function createDevice() {
  const salt=random();
  const credential=await navigator.credentials.create({publicKey:{
    rp:{name:'Мои финансы'},user:{id:random(),name:'Журнал на телефоне',displayName:'Мои финансы'},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',userVerification:'required'},
    challenge:random(),timeout:60000,extensions:{prf:{}},
  }});
  if (!credential?.getClientExtensionResults().prf?.enabled || credential.authenticatorAttachment==='cross-platform') {
    throw new Error('device');
  }
  return {id:encode(credential.rawId),salt};
}

// Verify the platform credential before enabling it. An assertion alone cannot decrypt the journal.
async function verifyDevice({id,salt}) {
  const challenge=random();
  const credential=await navigator.credentials.get({publicKey:{
    challenge,allowCredentials:[{type:'public-key',id:decode(id),transports:['internal']}],
    userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:salt}}},
  }});
  if (!credential || credential.authenticatorAttachment==='cross-platform' || encode(credential.rawId)!==id) {
    throw new Error('device');
  }
  const client=JSON.parse(new TextDecoder().decode(credential.response.clientDataJSON));
  const flags=new Uint8Array(credential.response.authenticatorData)[32];
  if (client.type!=='webauthn.get' || client.origin!==location.origin || client.crossOrigin ||
      client.challenge!==encode(challenge) || (flags & 5)!==5) throw new Error('device');
  const secret=credential.getClientExtensionResults().prf?.results?.first;
  if (secret?.byteLength!==32) throw new Error('device');
  return secret;
}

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
  const toggle=byId('device-toggle'), system=byId('unlock-device');
  const save=byId('pin-save'), cancel=byId('pin-cancel');
  system.textContent=deviceLabel;
  let active=false, ready=false, busy=false, hiddenAt, timer, sequence=0;
  let device,mode,applyDevice,candidate,expiry;
  let supported=false;
  function showDeviceOption() {
    system.hidden=!(supported && device);
    toggle.hidden=!supported && !device;
    toggle.textContent=device ? 'Отключить ключ доступа' : 'Подключить ключ доступа';
    byId('device-note').textContent=!supported ? 'Системная разблокировка недоступна в этом браузере. Используйте PIN-код приложения.'
      : device ? 'Ключ доступа подключён. PIN-код приложения тоже действует.'
      : deviceLabel+'. PIN-код приложения останется запасным способом.';
  }
  if (phone) supportsDevice().then(value=>{supported=value;showDeviceOption();});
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

  function problem(node,cause,usingDevice=false) {
    const hint = cause.message==='cooldown' ? 'Пять ошибок. Подождите минуту и попробуйте снова.'
      : cause.message==='pin' ? 'Неверный PIN-код.'
      : cause.name==='NotAllowedError' || cause.name==='AbortError' ? 'Проверка отменена. Можно ввести PIN-код приложения.'
      : usingDevice ? 'Не удалось использовать ключ доступа. PIN-код приложения по-прежнему действует.'
      : 'Не удалось открыть хранилище. Повторите попытку.';
    message(node,hint,true);
  }

  function clearEnrollment() {
    clearTimeout(expiry);
    applyDevice=candidate=undefined;
  }

  function edit(action) {
    clearEnrollment();
    mode=action;
    showDeviceOption();
    settings.reset();
    message(feedback,'');
    byId('lock-actions').hidden=!active || Boolean(mode);
    settings.hidden=active && !mode;
    old.parentElement.hidden=old.disabled=!active;
    next.parentElement.hidden=next.disabled=repeat.parentElement.hidden=repeat.disabled=['off','device'].includes(mode);
    cancel.hidden=!active;
    save.textContent=mode==='device' ? (device ? 'Отключить ключ доступа' : 'Продолжить')
      : mode==='off' ? 'Подтвердить отключение' : active ? 'Сохранить PIN-код' : 'Включить блокировку';
    byId('pin-note').textContent=mode==='off' ? 'Введите текущий PIN-код, чтобы убрать блокировку на этом телефоне.'
      : mode==='device' ? (device ? 'Введите PIN-код приложения. Сам ключ останется в менеджере паролей телефона.'
        : 'Введите PIN-код приложения. Затем создайте и проверьте ключ доступа на телефоне.')
      : active ? 'Блокировка включена на этом телефоне. Для разблокировки без сети нужен действующий сеанс.'
      : 'Задайте 6 цифр для этого телефона. Без PIN-кода можно потерять доступ к неотправленным записям.'
        +(supported ? ' Затем можно подключить ключ доступа.' : '');
    if (mode) old.focus();
  }
  byId('pin-change').onclick=()=>edit('change');
  byId('pin-disable').onclick=()=>edit('off');
  toggle.onclick=()=>edit('device');
  cancel.onclick=()=>edit();
  panel.ontoggle=()=>{ if (!panel.open) edit(); };

  // Each WebAuthn prompt starts on a separate user gesture, including in Safari.
  async function changeDevice(previous,current) {
    if (!applyDevice) {
      const apply=await authorizeDeviceChange(previous);
      if (current!==sequence || !panel.open || mode!=='device') return;
      if (!device) {
        applyDevice=apply;
        expiry=setTimeout(()=>{ edit(); message(feedback,'Начните подключение заново.',true); },90000);
        old.disabled=old.parentElement.hidden=true;
        save.textContent='Создать ключ доступа';
        message(feedback,'Подтвердите создание ключа на этом телефоне.');
        return;
      }
      await apply(null);
      device=undefined;
    } else if (!candidate) {
      const credential=await createDevice();
      if (current!==sequence || !applyDevice) return;
      candidate=credential;
      save.textContent='Проверить и включить';
      message(feedback,'Проверьте ключ, чтобы включить разблокировку.');
      return;
    } else {
      const secret=await verifyDevice(candidate);
      if (current!==sequence || !applyDevice) return;
      device=await applyDevice(candidate,secret);
    }
    if (current!==sequence) return;
    edit();
    message(feedback,device ? 'Ключ доступа подключён.' : 'Ключ доступа отключён. PIN-код действует.');
  }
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
    busy=save.disabled=cancel.disabled=true;
    const usingDevice=mode==='device';
    message(feedback,usingDevice ? 'Проверяем…' : 'Обновляем защиту записей…');
    try {
      if (usingDevice) return await changeDevice(previous,current);
      await configurePin(previous,value);
      if (current!==sequence) return;
      active=Boolean(value);
      if (!active) device=undefined;
      edit();
      if (active && document.hidden) conceal();
      message(feedback,active ? 'PIN-код сохранён на этом телефоне.' : 'Блокировка отключена.');
    } catch (cause) {
      if (current!==sequence) return;
      if (applyDevice) edit();
      problem(feedback,cause,usingDevice);
    } finally {
      busy=save.disabled=cancel.disabled=false;
    }
  };

  function showLock() {
    if (!active) return;
    sequence++;
    hideJournal();
    clearEnrollment();
    lockJournal();
    ready=false;
    panel.open=false;
    settings.reset();
    pin.value='';
    message(error,'');
    screen.hidden=false;
    window.scrollTo(0,0);
    if (!document.hidden) (system.hidden ? pin : system).focus({preventScroll:true});
  }
  byId('lock-now').onclick=showLock;
  byId('unlock-exit').onclick=signOut;
  system.onclick=()=>unlock(true);
  unlockForm.onsubmit=event=>{event.preventDefault();void unlock(false);};
  async function unlock(usingDevice) {
    if (busy || screen.hidden) return;
    const current=sequence;
    const value=pin.value;
    pin.value='';
    busy=system.disabled=unlockForm.querySelector('button').disabled=true;
    message(error,'Проверяем…');
    try {
      if (usingDevice) {
        const secret=await verifyDevice(device);
        if (current!==sequence) return;
        await unlockWithDevice(device,secret);
      } else await unlockJournal(value);
      if (current!==sequence || document.hidden) { lockJournal(); message(error,''); return; }
      ready=true;
      await restore();
    } catch (cause) {
      if (current!==sequence) return;
      problem(error,cause,usingDevice);
      pin.focus();
    } finally { busy=system.disabled=unlockForm.querySelector('button').disabled=false; }
  }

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
      device=lock?.device;
      showDeviceOption();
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
      clearEnrollment();
      device=undefined;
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
