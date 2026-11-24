import { brand, icon } from '../components/ui.js';

const sessionKey = 'basedesk.session';

export function readSession() {
  try {
    const session = JSON.parse(localStorage.getItem(sessionKey));
    if (typeof session?.email === 'string' &&
        /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(session.userId)) return session;
  } catch {
    // Старый или повреждённый локальный сеанс можно начать заново.
  }
  return null;
}

export function signOut() {
  localStorage.removeItem(sessionKey);
}

export function mountLogin(root, onLogin) {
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
            <input class="bd-input" name="password" type="password" autocomplete="current-password" placeholder="Введите пароль" required aria-describedby="login-password-error">
            <button class="bd-button bd-button--icon" type="button" aria-label="Показать пароль">${icon('eye')}</button>
          </span>
          <span class="bd-error" id="login-password-error" hidden></span>
        </label>
        <p class="bd-error" data-login-error role="alert" hidden></p>
        <button class="bd-button bd-button--primary" type="submit">Войти</button>
      </form>
    </section>
    <p class="bd-login__caption">BaseDesk — всё для работы вашего бизнеса в одном месте.</p>
  </main>`;
  const form = root.querySelector('form');
  const { email, password } = form.elements;
  const toggle = form.querySelector('[type=button]');
  const button = form.querySelector('[type=submit]');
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

  for (const field of [email, password]) field.addEventListener('input', () => fieldError(field, ''));
  form.onsubmit = async event => {
    event.preventDefault();
    if (button.disabled) return;
    fieldError(email, !email.value.trim() ? 'Введите электронную почту.' : email.validity.valid ? '' : 'Проверьте адрес.');
    fieldError(password, password.value.trim() ? '' : 'Введите пароль.');
    const invalid = form.querySelector('[aria-invalid=true]');
    if (invalid) {
      invalid.focus();
      return;
    }

    button.disabled = true;
    const error = form.querySelector('[data-login-error]');
    error.hidden = true;
    try {
      const address = email.value.trim().toLowerCase();
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('basedesk-demo:' + address));
      const hex = Array.from(new Uint8Array(digest).slice(0, 16), byte => byte.toString(16).padStart(2, '0')).join('');
      const userId = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
      const session = { email: address, userId };
      localStorage.setItem(sessionKey, JSON.stringify(session));
      onLogin(session);
    } catch {
      error.textContent = 'Не удалось сохранить демонстрационный сеанс.';
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  };
}
