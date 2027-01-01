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
  const back = byId('login-back');
  const code = byId('login-code');
  const password = byId('owner-password');
  let provider, challenge, timer, busy = false;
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
      forgetChallenge();
      notice('Время действия кода истекло. Запросите новый.', true);
    }
    const waiting = Math.max(0, Math.ceil((retryAt-now)/1000));
    const resume = telegram && challenge?.paused;
    const checking = telegram && Boolean(challenge) && !resume;
    back.hidden = !checking;
    back.disabled = busy;
    title.textContent = telegram ? (checking ? 'Введите код' : 'Вход через Telegram') : 'Вход';
    intro.textContent = telegram ? (checking ? 'Отправили шесть цифр в личный чат с ботом. Код действует 5 минут.'
      : 'Получите одноразовый код в Telegram на привязанном аккаунте владельца.')
      : provider ? 'Введите пароль владельца, чтобы открыть журнал.' : 'Для первого входа нужно подключение к серверу.';
    byId('telegram-symbol').toggleAttribute('hidden',!telegram);
    form.hidden = !checking && provider !== 'password';
    password.disabled = password.parentElement.hidden = provider !== 'password';
    code.disabled = code.parentElement.hidden = !checking;
    byId('login-retry').hidden = Boolean(provider);
    send.hidden = !telegram;
    send.disabled = busy || (!resume && waiting > 0);
    send.classList.toggle('cancel-edit',checking);
    send.textContent = resume ? 'Ввести код из Telegram' : waiting ? 'Новый код через ' + waiting + ' с' : checking ? 'Отправить ещё раз' : 'Получить код';
    submit.disabled = busy;
    submit.textContent = 'Войти';
    if (challenge || waiting) timer = setTimeout(render,1000);
  }

  function open(method, message = '') {
    provider = method;
    form.reset();
    if (provider === 'telegram') {
      let pending;
      try { pending = JSON.parse(sessionStorage.getItem(pendingKey)); } catch { forgetChallenge(); }
      if (/^[\w-]{43}$/.test(pending?.challengeId) && pending.expiresAt > Date.now()) {
        challenge = pending;
        retryAt = Math.max(retryAt, pending.retryAt || 0);
      } else forgetChallenge();
    } else forgetChallenge();
    panel.hidden = false;
    notice(message);
    render();
  }

  function close() {
    clearTimeout(timer);
    forgetChallenge();
    retryAt = 0;
    form.reset();
    panel.hidden = true;
  }

  async function post(url, payload) {
    const response = await fetch(url, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload), signal:AbortSignal.timeout(10000),
    });
    const data = await response.json();
    if (response.status === 429) {
      if (provider === 'telegram') {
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
    if (response.status === 401) {
      notice(provider === 'telegram' ? 'Неверный код. Проверьте цифры в Telegram.' : 'Неверный пароль.',true);
      (provider === 'telegram' ? code : password).select();
      return;
    }
    if (!response.ok) throw new Error('Login failed');
    return data;
  }

  function showCodeStep(visible) {
    if (visible) delete challenge.paused;
    else challenge.paused = true;
    sessionStorage.setItem(pendingKey,JSON.stringify(challenge));
    code.value = '';
    notice('');
    render();
    (visible ? code : send).focus();
  }

  back.onclick = () => {
    if (!busy && challenge) showCodeStep(false);
  };

  send.onclick = async () => {
    if (busy || send.disabled) return;
    if (challenge?.paused && challenge.expiresAt > Date.now()) return showCodeStep(true);
    busy = true;
    clearTimeout(timer);
    back.disabled = send.disabled = submit.disabled = true;
    send.textContent = 'Отправляем…';
    notice('');
    try {
      const result = await post('/api/session/telegram',{challengeId:challenge?.challengeId});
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
      render();
      if (challenge) code.focus();
    }
  };

  form.onsubmit = async event => {
    event.preventDefault();
    if (busy || form.hidden) return;
    busy = true;
    clearTimeout(timer);
    back.disabled = send.disabled = submit.disabled = true;
    submit.textContent = 'Проверяем…';
    notice('');
    try {
      const result = await post('/api/session',provider === 'telegram'
        ? {challengeId:challenge?.challengeId,code:code.value} : {password:password.value});
      if (!result) return;
      if (!result.authenticated || !(result.expiresAt > Date.now())) throw new Error('Invalid session');
      await enterApp(result.expiresAt);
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
