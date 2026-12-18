import { authConfigured, getSession, safeNext, sendPasswordReset, signIn, updatePassword } from './auth.js';

const UNAUTHORIZED = 'Those credentials are not authorized.';

function show(form, visible) {
  form.classList.toggle('hidden', !visible);
}

export async function mountLogin() {
  const form = document.getElementById('login-form');
  const resetForm = document.getElementById('reset-form');
  const passwordForm = document.getElementById('new-password-form');
  const alertEl = document.getElementById('login-alert');
  const sub = document.getElementById('login-sub');
  if (!form || !resetForm || !passwordForm || !alertEl) return;

  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const recovering = hash.get('type') === 'recovery';
  const next = safeNext(params.get('next') || '/dashboard');

  function setAlert(message, role) {
    alertEl.textContent = message || '';
    alertEl.classList.toggle('hidden', !message);
    if (role) alertEl.setAttribute('role', role);
  }

  if (!authConfigured) {
    setAlert('Studio sign-in is not configured on this server.', 'alert');
  } else if (params.get('reason') === 'unauthorized') {
    setAlert(UNAUTHORIZED, 'alert');
  } else if (params.get('reason') === 'offline') {
    setAlert('The proof service is not reachable from this session.', 'alert');
  }

  if (recovering) {
    show(form, false);
    show(resetForm, false);
    show(passwordForm, true);
    if (sub) sub.textContent = 'Choose a new password for this studio account.';
  }

  document.getElementById('login-forgot')?.addEventListener('click', () => {
    show(form, false);
    show(resetForm, true);
    show(passwordForm, false);
    setAlert('');
    if (sub) sub.textContent = 'Send a reset link to an approved studio email.';
  });
  document.getElementById('login-back')?.addEventListener('click', () => {
    show(form, true);
    show(resetForm, false);
    show(passwordForm, false);
    setAlert('');
    if (sub) sub.textContent = 'Sign in to open the 3D proof studio and saved client links.';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    const button = form.querySelector('button[type="submit"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Signing in...';
    }
    setAlert('');
    const result = await signIn(email, password);
    if (!result.ok) {
      setAlert(result.message || UNAUTHORIZED, 'alert');
      if (button) {
        button.disabled = false;
        button.textContent = 'Sign in';
      }
      return;
    }
    location.assign(next);
  });

  resetForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = String(new FormData(resetForm).get('email') || '').trim();
    const button = resetForm.querySelector('button[type="submit"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Sending...';
    }
    setAlert('');
    if (!email || email.length > 254 || !email.includes('@')) {
      setAlert('If that email belongs to an approved administrator, a password reset link will be sent.', 'status');
      if (button) {
        button.disabled = false;
        button.textContent = 'Send reset link';
      }
      return;
    }
    const result = await sendPasswordReset(email);
    setAlert(result.message, result.ok ? 'status' : 'alert');
    if (button) {
      button.disabled = false;
      button.textContent = 'Send reset link';
    }
  });

  passwordForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const password = String(new FormData(passwordForm).get('password') || '');
    const button = passwordForm.querySelector('button[type="submit"]');
    if (password.length < 8 || password.length > 128) {
      setAlert('Use a password between 8 and 128 characters.', 'alert');
      return;
    }
    if (button) {
      button.disabled = true;
      button.textContent = 'Saving...';
    }
    const result = await updatePassword(password);
    if (!result.ok) {
      setAlert(result.message || 'Password could not be updated.', 'alert');
      if (button) {
        button.disabled = false;
        button.textContent = 'Update password';
      }
      return;
    }
    location.assign('/dashboard');
  });

  if (!recovering) {
    const session = await getSession();
    if (session && !params.get('reason')) location.replace(next);
  }
}
