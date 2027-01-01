// Challenge identifiers only live in the requesting tab. Never persist an OTP or a password.
const pendingKey = 'finance.telegram.pending';
const byId = id => document.getElementById(id);

export function setupLogin(enterApp, reconnect) {
  const panel = byId('login-screen');
  const title = byId('login-title');
  const intro = byId('login-intro');
  const form = byId('login-form');
  const feedback = byId('login-feedback');
  const submit = byId('login-submit');
  const send = byId('send-code');
  const register = byId('register');
  const sendLabel = byId('send-label');
  const telegramAction = sendLabel.textContent;
  const back = byId('login-back');
  const code = byId('login-code');
  const telegramName = byId('telegram-username');
  const username = byId('owner-username');
  const password = byId('owner-password');
  const settings = byId('credentials-panel');
  const credentials = byId('credentials-form');
  const settingsFeedback = byId('credentials-feedback');
  const later = byId('credentials-later');
  const resend = byId('credentials-resend');
  const saveCredentials = credentials.querySelector('[type=submit]');
  const proof = credentials.elements.proof;
  let confirmation, confirmationTimer, saving;
  let provider, challenge, timer, busy = false, telegramOpen = false;
  let retryAt = 0;

  function notice(text, error = false) {
    feedback.textContent = text;
    feedback.dataset.error = String(error);
  }

  function forgetChallenge() {
    sessionStorage.removeItem(pendingKey);
    challenge = undefined;
    code.value = '';
  }

  function render() {
    clearTimeout(timer);
    const telegram = provider === 'telegram';
    const now = Date.now();
    if (challenge && challenge.expiresAt <= now && !busy) {
      if (!challenge.restart) notice('Время действия кода истекло. Запросите новый.', true);
      forgetChallenge();
    }
    const waiting = Math.max(0, Math.ceil((retryAt-now)/1000));
    const checking = telegram && Boolean(challenge) && !challenge.restart;
    const naming = telegramOpen && !checking;
    const menu = telegram && !telegramOpen;
    back.hidden = !telegramOpen;
    back.disabled = busy;
    title.textContent = checking ? 'Введите код' : naming ? 'Вход через Telegram' : 'Вход';
    intro.hidden = menu;
    intro.textContent = checking ? 'Отправили код в личный чат с ботом «Мои финансы». Он действует 5 минут.'
      : naming ? 'Бот отправит код в личный чат. Имя можно указать с @ или без него.'
      : provider ? 'Введите пароль владельца, чтобы открыть журнал.' : 'Для первого входа нужно подключение к серверу.';
    byId('telegram-symbol').toggleAttribute('hidden',checking);
    register.hidden = byId('login-divider').hidden = !menu;
    form.hidden = !provider;
    username.disabled = username.parentElement.hidden = !menu;
    password.disabled = password.parentElement.hidden = !provider || telegramOpen;
    telegramName.disabled = telegramName.parentElement.hidden = !naming;
    code.disabled = code.parentElement.hidden = !checking;
    byId('login-retry').hidden = Boolean(provider);
    send.hidden = !telegram || naming;
    send.classList.toggle('cancel-edit',checking);
    send.disabled = busy || waiting > 0;
    register.setAttribute('aria-disabled',String(send.disabled));
    const countdown = 'Новый код через ' + waiting + ' с';
    sendLabel.textContent = waiting ? countdown : checking ? 'Отправить ещё раз' : telegramAction;
    submit.disabled = busy || (naming && (!telegramName.value.trim() || waiting > 0));
    submit.textContent = naming ? (waiting ? countdown : 'Получить код') : 'Войти';
    if (challenge || waiting) timer = setTimeout(render,1000);
  }

  function open(method, message = '') {
    provider = method;
    form.reset();
    credentials.reset();
    resetProof();
    settings.open = false;
    settings.hidden = true;
    byId('profile').after(settings);
    later.hidden = true;
    settingsFeedback.textContent = '';
    if (provider === 'telegram') {
      let pending;
      try { pending = JSON.parse(sessionStorage.getItem(pendingKey)); } catch { forgetChallenge(); }
      if (/^[\w-]{43}$/.test(pending?.challengeId) && pending.expiresAt > Date.now()) {
        challenge = pending;
        retryAt = Math.max(retryAt, pending.retryAt || 0);
      } else forgetChallenge();
    } else forgetChallenge();
    telegramOpen = Boolean(challenge && !challenge.restart);
    panel.hidden = false;
    notice(message);
    render();
  }

  function close({method, username:currentName, provider:sessionProvider}) {
    clearTimeout(timer);
    forgetChallenge();
    retryAt = 0;
    form.reset();
    panel.hidden = true;
    settings.hidden = sessionProvider !== 'telegram';
    credentials.hidden = method !== 'telegram';
    credentials.elements.username.value = currentName ?? '';
    byId('credentials-help').textContent = credentials.hidden
      ? 'Чтобы сменить логин или пароль, войдите через Telegram.'
      : currentName ? 'Подтвердите изменения новым кодом из Telegram. Сеансы входа по паролю завершатся.'
      : 'Для входа без кода задайте логин и пароль. Подтвердите их отдельным кодом из Telegram.';
  }

  function resetProof() {
    clearTimeout(confirmationTimer);
    confirmation = undefined;
    proof.value = '';
    proof.disabled = proof.parentElement.hidden = resend.hidden = true;
    saveCredentials.textContent = 'Получить код подтверждения';
  }

  function refreshProof() {
    clearTimeout(confirmationTimer);
    if (!confirmation) return;
    if (Date.now() >= confirmation.expiresAt) {
      resetProof();
      settingsFeedback.dataset.error = 'true';
      settingsFeedback.textContent = 'Срок действия кода истёк. Запросите новый.';
      return;
    }
    const seconds = Math.ceil((confirmation.retryAt - Date.now())/1000);
    resend.disabled = seconds > 0;
    resend.textContent = seconds > 0 ? 'Новый код через ' + seconds + ' с' : 'Отправить ещё раз';
    confirmationTimer = setTimeout(refreshProof,1000);
  }

  proof.oninput = () => { proof.value = proof.value.replace(/\D/g,'').slice(0,6); };
  resend.onclick = () => { if (!saving && !resend.disabled) saveSettings(true); };

  later.onclick = () => {
    credentials.reset();
    resetProof();
    settingsFeedback.textContent = '';
    settings.open = false;
    later.hidden = true;
  };

  credentials.onsubmit = event => {
    event.preventDefault();
    return saveSettings(!confirmation);
  };

  async function saveSettings(requestCode) {
    const fields = credentials.elements;
    if (settings.hidden || credentials.hidden || saving) return;
    settingsFeedback.dataset.error = 'true';
    if (!fields.username.value.trim()) {
      settingsFeedback.textContent = 'Введите логин.';
      fields.username.focus();
      return;
    }
    if (fields.password.value !== fields.confirm.value) {
      settingsFeedback.textContent = 'Пароли не совпадают.';
      fields.confirm.focus();
      return;
    }
    const canSkip = !later.hidden;
    saving = saveCredentials.disabled = resend.disabled = true;
    clearTimeout(confirmationTimer);
    later.hidden = true;
    settingsFeedback.textContent = requestCode ? 'Отправляем код…' : 'Проверяем код…';
    try {
      const response = await fetch('/api/session/credentials', {
        method:requestCode ? 'POST' : 'PUT', headers:{'Content-Type':'application/json'},
        body:JSON.stringify(requestCode ? {} : {username:fields.username.value.trim(),password:fields.password.value,
          challengeId:confirmation.challengeId,code:proof.value}),
        signal:AbortSignal.timeout(10000),
      });
      const data = await response.json();
      if (settings.hidden) return;
      if (data.error === 'invalid_code') {
        settingsFeedback.textContent = 'Неверный код. Проверьте сообщение об изменении логина и пароля.';
        proof.select();
        return;
      }
      if (response.status === 410 || response.status === 429) {
        if (response.status === 410 || !requestCode) resetProof();
        settingsFeedback.textContent = response.status === 410 ? 'Код недействителен. Запросите новый.'
          : 'Повторите через ' + (data.retryAfter || 60) + ' с.';
        return;
      }
      if (response.status === 401 || response.status === 403) {
        settingsFeedback.textContent = 'Для изменения данных войдите через Telegram.';
        return;
      }
      if (response.status === 400) {
        settingsFeedback.textContent = 'Проверьте логин и длину пароля.';
        return;
      }
      if (!response.ok) throw new Error('Credential update failed');
      if (requestCode) {
        confirmation = {...data,retryAt:Date.now()+data.retryAfter*1000};
        proof.value = '';
        proof.disabled = proof.parentElement.hidden = resend.hidden = false;
        saveCredentials.textContent = 'Подтвердить и сохранить';
        settingsFeedback.dataset.error = 'false';
        settingsFeedback.textContent = 'Код для изменения логина и пароля отправлен в Telegram. Он действует 5 минут.';
        proof.focus();
        return;
      }
      resetProof();
      fields.username.value = data.username;
      fields.password.value = fields.confirm.value = '';
      byId('credentials-help').textContent = 'Подтвердите изменения новым кодом из Telegram. Сеансы входа по паролю завершатся.';
      settingsFeedback.dataset.error = 'false';
      settingsFeedback.textContent = 'Сохранено. Теперь можно войти по логину и паролю или через Telegram.';
    } catch {
      settingsFeedback.textContent = 'Не удалось сохранить. Проверьте подключение и повторите попытку.';
    } finally {
      saving = saveCredentials.disabled = false;
      refreshProof();
      if (canSkip && !settings.hidden && (requestCode || settingsFeedback.dataset.error === 'true')) later.hidden = false;
    }
  }

  async function post(url, payload) {
    const response = await fetch(url, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload), signal:AbortSignal.timeout(url === '/api/session/telegram' ? 18000 : 10000),
    });
    const data = await response.json();
    if (response.status === 429) {
      if (url === '/api/session/telegram' || payload.code !== undefined) {
        retryAt = Date.now() + (data.retryAfter || 60)*1000;
        if (url === '/api/session') forgetChallenge();
      }
      notice('Слишком много попыток. Подождите и попробуйте снова.',true);
      return;
    }
    if (response.status === 410) {
      forgetChallenge();
      notice('Код уже использован или истёк. Запросите новый.',true);
      return;
    }
    if (data.error === 'invalid_telegram_username') {
      showTelegramName();
      notice('Проверьте имя пользователя в настройках Telegram и попробуйте снова.',true);
      return;
    }
    if (response.status === 401) {
      notice(payload.code !== undefined ? 'Неверный код. Проверьте цифры в Telegram.' : 'Неверный логин или пароль.',true);
      (payload.code !== undefined ? code : password).select();
      return;
    }
    if (!response.ok) throw new Error('Login failed');
    return data;
  }

  function showTelegramName() {
    if (challenge && !challenge.restart) {
      retryAt = 0;
      challenge = {...challenge, restart:true, retryAt};
      sessionStorage.setItem(pendingKey,JSON.stringify(challenge));
    }
    telegramOpen = true;
    password.value = '';
    code.value = '';
    notice('');
    render();
    telegramName.focus();
  }

  back.onclick = () => {
    if (busy) return;
    if (!code.disabled) return showTelegramName();
    telegramOpen = false;
    telegramName.value = '';
    notice('');
    render();
    send.focus();
  };

  function beginRequest() {
    busy = true;
    clearTimeout(timer);
    back.disabled = send.disabled = submit.disabled = true;
    register.setAttribute('aria-disabled','true');
    notice('');
  }

  register.onclick = event => {
    event.preventDefault();
    send.click();
  };

  send.onclick = () => {
    if (busy || send.disabled || send.hidden) return;
    if (code.disabled || !telegramName.value) return showTelegramName();
    return requestCode();
  };

  telegramName.oninput = () => {
    notice('');
    submit.disabled = busy || !telegramName.value.trim() || retryAt > Date.now();
  };

  async function requestCode() {
    const name = telegramName.value.trim();
    if (!/^@?[a-zA-Z0-9_]{1,32}$/.test(name)) {
      notice('Используйте латинские буквы, цифры и знак подчёркивания.',true);
      telegramName.focus();
      return;
    }
    beginRequest();
    telegramName.readOnly = true;
    (code.disabled ? submit : sendLabel).textContent = 'Отправляем…';
    try {
      const result = await post('/api/session/telegram',{username:name,challengeId:challenge?.challengeId,restart:challenge?.restart});
      if (!result) return;
      if (!/^[\w-]{43}$/.test(result.challengeId) || !(result.expiresAt > Date.now())) throw new Error('Invalid challenge');
      retryAt = Date.now() + result.retryAfter*1000;
      challenge = {challengeId:result.challengeId, expiresAt:result.expiresAt, retryAt};
      sessionStorage.setItem(pendingKey,JSON.stringify(challenge));
      code.value = '';
    } catch {
      notice('Не удалось отправить код. Проверьте подключение и повторите попытку.',true);
    } finally {
      busy = false;
      telegramName.readOnly = false;
      render();
      if (!code.disabled) code.focus();
    }
  }

  form.onsubmit = async event => {
    event.preventDefault();
    if (busy || form.hidden || submit.disabled) return;
    if (!telegramName.disabled) return requestCode();
    beginRequest();
    submit.textContent = 'Проверяем…';
    try {
      const result = await post('/api/session',code.disabled
        ? {username:username.disabled ? undefined : username.value.trim(),password:password.value}
        : {challengeId:challenge?.challengeId,code:code.value});
      if (!result) return;
      if (!result.authenticated || !(result.expiresAt > Date.now())) throw new Error('Invalid session');
      await enterApp(result);
    } catch {
      notice('Не удалось войти. Проверьте подключение и повторите попытку.',true);
    } finally {
      busy = false;
      if (!panel.hidden) render();
    }
  };

  code.oninput = () => {
    code.value = code.value.replace(/\D/g,'').slice(0,6);
    notice('');
  };
  byId('login-retry').onclick = reconnect;
  return {open,close};
}
