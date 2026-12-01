import { brand, icon } from '../components/ui.js';

async function localDemoSignIn(email) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('basedesk-demo:' + email));
  const hex = Array.from(new Uint8Array(digest).slice(0, 16), byte => byte.toString(16).padStart(2, '0')).join('');
  const userId = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  return { email, userId };
}

export function mountLogin(root, onLogin, { signIn = localDemoSignIn, register, canRemember } = {}) {
  root.innerHTML = `<main class="bd-login">
    <section class="bd-panel bd-login__card">
      <header>
        ${brand}
        <h1>С возвращением!</h1>
        <p class="bd-muted">Войдите в аккаунт, чтобы продолжить работу.</p>
      </header>
      <form class="bd-login__form" novalidate>
        <label class="bd-field">Электронная почта
          <span class="bd-field-icon">${icon('mail')}
            <input class="bd-input" name="email" type="email" autocomplete="username" placeholder="example@mail.ru" required maxlength="254" aria-describedby="login-email-error">
          </span>
          <span class="bd-error" id="login-email-error" hidden></span>
        </label>
        <label class="bd-field">Пароль
          <span class="bd-field-icon">${icon('lock')}
            <input class="bd-input" name="password" type="password" maxlength="256" autocomplete="current-password" placeholder="Введите пароль" required aria-describedby="login-password-error">
            <button class="bd-button bd-button--icon" type="button" data-toggle-password aria-label="Показать пароль">${icon('eye')}</button>
          </span>
          <span class="bd-error" id="login-password-error" hidden></span>
        </label>
        <label class="bd-field" data-confirm-field hidden>Повтори пароль
          <span class="bd-field-icon">${icon('lock')}
            <input class="bd-input" name="confirm" type="password" maxlength="256" autocomplete="new-password" aria-describedby="login-confirm-error">
          </span>
          <span class="bd-error" id="login-confirm-error" hidden></span>
        </label>
        ${canRemember ? '<label class="bd-login__remember"><input name="remember" type="checkbox">Запомнить вход на этом компьютере</label>' : ''}
        <p class="bd-error" data-login-error role="alert" hidden></p>
        <button class="bd-button bd-button--primary" type="submit">Войти</button>
        ${register ? '<button class="bd-button" type="button" data-toggle-register>Создать аккаунт</button>' : ''}
      </form>
    </section>
    <p class="bd-login__caption">BaseDesk — всё для работы вашего бизнеса в одном месте.</p>
  </main>`;
  const form = root.querySelector('form');
  const { email, password, confirm, remember } = form.elements;
  const toggle = form.querySelector('[data-toggle-password]');
  const button = form.querySelector('[type=submit]');
  const switchMode = form.querySelector('[data-toggle-register]');
  const error = form.querySelector('[data-login-error]');
  let registering = false;
  toggle.onclick = () => {
    password.type = password.type === 'password' ? 'text' : 'password';
    toggle.setAttribute('aria-label', password.type === 'text' ? 'Скрыть пароль' : 'Показать пароль');
  };

  function fieldError(field, message) {
    const target = root.querySelector('#login-' + field.name + '-error');
    target.textContent = message;
    target.hidden = !message;
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }

  if (switchMode) {
    switchMode.onclick = () => {
      registering = !registering;
      const title = registering ? 'Создать аккаунт' : 'С возвращением!';
      root.querySelector('.bd-login__card h1').textContent = title;
      root.querySelector('.bd-login__card header p').textContent = registering
        ? 'Укажи email и придумай пароль от 12 символов.'
        : 'Войдите в аккаунт, чтобы продолжить работу.';
      button.textContent = registering ? 'Зарегистрироваться' : 'Войти';
      switchMode.textContent = registering ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт';
      form.querySelector('[data-confirm-field]').hidden = !registering;
      password.autocomplete = registering ? 'new-password' : 'current-password';
      password.value = '';
      confirm.value = '';
      if (password.type === 'text') toggle.click();
      for (const field of [email, password, confirm]) fieldError(field, '');
      error.hidden = true;
      (email.value ? password : email).focus();
    };
  }
  for (const field of [email, password, confirm]) field.addEventListener('input', () => fieldError(field, ''));
  form.onsubmit = async event => {
    event.preventDefault();
    if (button.disabled) return;
    fieldError(email, !email.value.trim() ? 'Введите электронную почту.' : email.validity.valid ? '' : 'Проверьте адрес.');
    fieldError(password, !password.value.trim() ? 'Введите пароль.'
      : registering && password.value.length < 12 ? 'Введите не менее 12 символов.' : '');
    if (registering) fieldError(confirm, confirm.value === password.value ? '' : 'Пароли не совпадают.');
    const invalid = form.querySelector('[aria-invalid=true]');
    if (invalid) {
      invalid.focus();
      return;
    }

    const rememberSession = Boolean(remember?.checked);
    const controls = [...form.elements].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    error.hidden = true;
    try {
      const address = email.value.trim().toLowerCase();
      const authenticate = registering ? register : signIn;
      const session = await authenticate(address, password.value);
      await onLogin(session, rememberSession);
    } catch (failure) {
      error.textContent = failure.status === 429 ? 'Слишком много попыток. Попробуйте через минуту.' : failure.message;
      error.hidden = false;
    } finally {
      controls.forEach(control => { control.disabled = false; });
    }
  };
}
