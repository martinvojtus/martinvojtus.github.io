import { supabase } from '/assets/config.js?v=24';
import { humanError, setStatus, validEmail } from '/assets/format.js?v=24';

const ALLOWED_EMAIL = 'martinvojtus@icloud.com';

let formBound = false;

function allowedSession(session) {
  return String(session?.user?.email || '').trim().toLowerCase() === ALLOWED_EMAIL;
}

function setMode(mode) {
  const register = mode === 'register';
  const loginTab = document.getElementById('tab-login');
  const registerTab = document.getElementById('tab-register');
  const submit = document.getElementById('auth-submit');
  const hint = document.getElementById('auth-hint');
  const password = document.getElementById('auth-password');
  const title = document.getElementById('login-title');
  loginTab?.classList.toggle('is-active', !register);
  registerTab?.classList.toggle('is-active', register);
  loginTab?.setAttribute('aria-selected', String(!register));
  registerTab?.setAttribute('aria-selected', String(register));
  if (submit) submit.textContent = register ? 'Vytvoriť účet' : 'Prihlásiť sa';
  if (hint) hint.hidden = !register;
  if (password) password.autocomplete = register ? 'new-password' : 'current-password';
  if (title) title.textContent = register ? 'Registrácia' : 'Prihlásenie';
  document.getElementById('auth-form')?.setAttribute('data-mode', mode);
}

function bindForm() {
  if (formBound) return;
  const form = document.getElementById('auth-form');
  if (!form) return;
  formBound = true;
  document.getElementById('tab-login')?.addEventListener('click', () => {
    setMode('login');
    setStatus(document.getElementById('auth-status'), '', '');
  });
  document.getElementById('tab-register')?.addEventListener('click', () => {
    setMode('register');
    setStatus(document.getElementById('auth-status'), '', '');
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitAuth().catch((error) => {
      setStatus(document.getElementById('auth-status'), humanError(error), 'error');
    });
  });
}

async function submitAuth() {
  const form = document.getElementById('auth-form');
  const emailInput = document.getElementById('auth-email');
  const passwordInput = document.getElementById('auth-password');
  const status = document.getElementById('auth-status');
  const submit = document.getElementById('auth-submit');
  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;
  const register = form.dataset.mode === 'register';

  if (!validEmail(email)) {
    setStatus(status, 'Zadaj platný e-mail.', 'error');
    emailInput.focus();
    return;
  }
  if (email !== ALLOWED_EMAIL) {
    setStatus(status, 'Tento účet sem nemá prístup.', 'error');
    emailInput.focus();
    return;
  }
  if (password.length < 6) {
    setStatus(status, 'Heslo musí mať aspoň 6 znakov.', 'error');
    passwordInput.focus();
    return;
  }

  submit.disabled = true;
  submit.setAttribute('aria-busy', 'true');
  submit.textContent = register ? 'Vytváram účet…' : 'Prihlasujem…';
  setStatus(status, '', '');

  try {
    if (register) {
      const redirect = `${window.location.origin}${window.location.pathname}`;
      let result = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirect },
      });
      if (result.error && /redirect/i.test(result.error.message || '')) {
        result = await supabase.auth.signUp({ email, password });
      }
      if (result.error) {
        setStatus(status, humanError(result.error), 'error');
        return;
      }
      const identities = result.data.user?.identities;
      if (Array.isArray(identities) && identities.length === 0) {
        setStatus(status, 'Tento e-mail už má účet. Prihlás sa.', 'error');
        setMode('login');
        return;
      }
      if (result.data.session) {
        setStatus(status, 'Účet je vytvorený.', 'ok');
        return;
      }
      setStatus(status, 'Účet je vytvorený. Potvrď ho v e-maile a potom sa prihlás.', 'ok');
      setMode('login');
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setStatus(status, humanError(error), 'error');
  } finally {
    submit.disabled = false;
    submit.removeAttribute('aria-busy');
    submit.textContent = form?.dataset.mode === 'register' ? 'Vytvoriť účet' : 'Prihlásiť sa';
  }
}

export function startPrivateApp({ title, onSignedIn, onSignedOut }) {
  const login = document.getElementById('login');
  const app = document.getElementById('app');
  const signedIn = document.getElementById('signed-in');
  bindForm();

  document.getElementById('sign-out')?.addEventListener('click', () => {
    supabase.auth.signOut().catch((error) => {
      setStatus(document.getElementById('auth-status'), humanError(error), 'error');
    });
  });

  const showOut = () => {
    if (app) app.hidden = true;
    if (login) login.hidden = false;
    if (signedIn) signedIn.textContent = '';
    const password = document.getElementById('auth-password');
    if (password) password.value = '';
    document.title = 'Prihlásenie';
    onSignedOut?.();
  };

  const showIn = (session) => {
    if (login) login.hidden = true;
    if (app) app.hidden = false;
    document.title = title;
    const email = session.user?.email;
    if (signedIn) signedIn.textContent = email ? `Prihlásený ako ${email}` : 'Prihlásený';
    onSignedIn?.(session);
  };

  let active = undefined;
  supabase.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => {
      const id = session?.user?.id ?? null;
      if (active === id) return;
      active = id;
      if (!session) showOut();
      else if (!allowedSession(session)) {
        showOut();
        supabase.auth.signOut().catch(() => {});
        setStatus(document.getElementById('auth-status'), 'Tento účet sem nemá prístup.', 'error');
      } else showIn(session);
    }, 0);
  });
}
