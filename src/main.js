import './style.css';
import { initScrollChoreography } from './scrollChoreography.js';
import { assertAllowed, getSession, loginUrl, signOut } from './auth.js';

function normalizePath(pathname) {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

const path = normalizePath(location.pathname);
const route = path === '/login'
  ? 'login'
  : path === '/studio'
    ? 'studio'
    : path === '/dashboard'
      ? 'dashboard'
      : 'home';

document.documentElement.classList.add(`route-${route}`);
document.body.classList.add(`route-${route}`);

boot().catch((error) => {
  console.error(error);
});

async function boot() {

function studioDest(cfg) {
  return cfg ? `/studio?cfg=${encodeURIComponent(cfg)}` : '/studio';
}

function point(id, href) {
  const node = document.getElementById(id);
  if (node) node.setAttribute('href', href);
}

const session = await getSession();
const studioHref = session ? '/studio' : loginUrl('/studio');
const dashHref = session ? '/dashboard' : loginUrl('/dashboard');
point('launch-studio', studioHref);
point('nav-studio', studioHref);
point('nav-proofs', dashHref);
const navLogin = document.getElementById('nav-login');
if (navLogin) {
  if (session) {
    navLogin.setAttribute('href', '/dashboard');
    navLogin.setAttribute('aria-label', 'Open Dashboard');
    navLogin.setAttribute('title', 'Open Dashboard');
    navLogin.classList.add('is-signed-in');
  } else {
    navLogin.setAttribute('href', loginUrl('/studio'));
    navLogin.setAttribute('aria-label', 'Studio Login');
    navLogin.setAttribute('title', 'Studio Login');
    navLogin.classList.remove('is-signed-in');
  }
}

if (route === 'home') {
  initScrollChoreography();
  document.querySelectorAll('[data-jump-cfg]').forEach((cell) => {
    cell.addEventListener('click', () => {
      const next = studioDest(cell.dataset.jumpCfg || '');
      location.href = session ? next : loginUrl(next);
    });
  });
}

if (route === 'login') {
  const { mountLogin } = await import('./loginView.js');
  await mountLogin();
}

if (route === 'dashboard') {
  if (!session) {
    location.replace(loginUrl('/dashboard'));
  } else {
    const { mountDashboard } = await import('./dashboardView.js');
    await mountDashboard();
  }
}

if (route === 'studio') {
  const next = `${location.pathname}${location.search}`;
  if (!session) {
    location.replace(loginUrl(next));
  } else {
    const allowed = await assertAllowed();
    if (!allowed.ok) {
      if (allowed.status === 401 || allowed.status === 403) await signOut();
      const reason = allowed.status === 0 ? 'offline' : 'unauthorized';
      location.replace(`/login?reason=${reason}&next=${encodeURIComponent(next)}`);
    } else {
      document.documentElement.classList.add('studio-ok');
      await import('./studioApp.js');
    }
  }
}
}
