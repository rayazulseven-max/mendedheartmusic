import { assertAllowed, authHeaders, loginUrl, signOut } from './auth.js';

const TEMPLATE_LABELS = {
  'jewel-2': '2-Panel Jewel',
  'jewel-4': '4-Panel Jewel',
  'jewel-6': '6-Panel Roll / Z-Fold',
  'usb-case': 'USB Case',
  'greeting-card': '5×7 Greeting Card',
  brochure: 'Tri-Fold Brochure',
  'business-card': 'Business Card',
};

function formatWhen(value) {
  if (!value) return '—';
  const time = Date.parse(value);
  if (Number.isNaN(time)) return '—';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(time);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function mountDashboard() {
  const root = document.getElementById('dashboard-root');
  const who = document.getElementById('dash-user');
  const signOutBtn = document.getElementById('dash-sign-out');
  if (!root) return;

  signOutBtn?.addEventListener('click', async () => {
    await signOut();
    location.href = '/';
  });

  root.innerHTML = '<p class="gate-sub">Checking session…</p>';
  const allowed = await assertAllowed();
  if (!allowed.ok) {
    if (allowed.status === 401 || allowed.status === 403) await signOut();
    const reason = allowed.status === 0 ? 'offline' : 'unauthorized';
    location.replace(`/login?reason=${reason}&next=${encodeURIComponent('/dashboard')}`);
    return;
  }
  if (who) who.textContent = allowed.email ? `Signed in as ${allowed.email}` : 'Signed in';
  render(root, allowed.proofs || []);
}

function render(root, proofs) {
  const nearest = proofs
    .map((proof) => Date.parse(proof.expiresAt))
    .filter((time) => !Number.isNaN(time))
    .sort((a, b) => a - b)[0];

  const rows = proofs.length
    ? proofs.map((proof) => {
        const label = TEMPLATE_LABELS[proof.template] || proof.template || 'Proof';
        const href = escapeHtml(proof.url);
        return `<tr>
          <td>
            <strong>${escapeHtml(proof.title || 'Untitled')}</strong>
            <span>${escapeHtml(proof.artist || '')}</span>
          </td>
          <td>${escapeHtml(label)}</td>
          <td>${escapeHtml(formatWhen(proof.createdAt))}</td>
          <td>${escapeHtml(formatWhen(proof.expiresAt))}</td>
          <td class="dash-actions">
            <button type="button" class="btn-secondary" data-copy="${href}">Copy link</button>
            <a class="btn-secondary" href="${href}" target="_blank" rel="noopener">Open</a>
            <a class="btn-secondary" href="/studio">Studio</a>
            <button type="button" class="btn-secondary dash-delete" data-delete="${escapeHtml(proof.id)}">Delete</button>
          </td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="5" class="dash-empty">No saved proofs yet. Open the 3D studio and create a client link.</td></tr>';

  root.innerHTML = `
    <div class="dash-cards">
      <article>
        <span class="caps">Saved proofs</span>
        <b>${proofs.length}</b>
      </article>
      <article>
        <span class="caps">Next expiry</span>
        <b>${nearest ? escapeHtml(formatWhen(nearest)) : '—'}</b>
      </article>
      <article>
        <span class="caps">Retention</span>
        <b>45D</b>
      </article>
    </div>
    <div class="dash-table-wrap">
      <table class="dash-table">
        <thead>
          <tr>
            <th>Project</th>
            <th>Template</th>
            <th>Created</th>
            <th>Expires</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="gate-alert hidden" id="dash-alert" role="status"></p>
  `;

  const alertEl = document.getElementById('dash-alert');
  const note = (message) => {
    if (!alertEl) return;
    alertEl.textContent = message;
    alertEl.classList.remove('hidden');
  };

  root.querySelectorAll('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const url = button.getAttribute('data-copy') || '';
      try {
        await navigator.clipboard.writeText(url);
        note('Client link copied.');
      } catch {
        note(url);
      }
    });
  });

  root.querySelectorAll('[data-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.getAttribute('data-delete');
      if (!id || !window.confirm('Delete this client proof link?')) return;
      button.disabled = true;
      const headers = await authHeaders();
      const response = await fetch(`/api/proofs/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (response.status === 401 || response.status === 403) {
        await signOut();
        location.replace(loginUrl('/dashboard'));
        return;
      }
      if (!response.ok) {
        button.disabled = false;
        note('That proof could not be deleted.');
        return;
      }
      button.closest('tr')?.remove();
      note('Proof deleted.');
    });
  });
}
