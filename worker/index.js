/**
 * Cloudflare Worker for mhm.rayazul.com
 * - GET  /p/:id            public read-only client proof (isolated by CSP)
 * - GET  /api/proofs       list saved proofs (Supabase session + allowlist)
 * - POST /api/proofs       store a proof at proofs/<id>.html
 * - POST /api/share        same upload, kept so older studio builds are not an open relay
 * - DELETE /api/proofs/:id delete one proof
 * - / /login /studio /dashboard  Vite app (index.html)
 */

const MAX_BYTES = 15 * 1024 * 1024;
const RETENTION_MS = 45 * 24 * 60 * 60 * 1000;
const SPA_PATHS = new Set(['/', '/login', '/studio', '/dashboard']);

// Standalone proofs from src/exporter.js are one HTML file:
// inline <style>, an inline import map, an inline module script, and
// Three.js modules from cdn.jsdelivr.net. Textures are data: URLs.
// connect-src 'none' blocks /api/*. sandbox without allow-same-origin
// gives the proof an opaque origin so it cannot read the studio session.
const PROOF_CSP = [
  "default-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "connect-src 'none'",
  "img-src data: blob:",
  "font-src data:",
  "style-src 'unsafe-inline'",
  "script-src 'unsafe-inline' https://cdn.jsdelivr.net",
  "worker-src blob:",
  "manifest-src 'none'",
  'sandbox allow-scripts',
].join('; ');

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function splitList(value) {
  return String(value || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

function isAllowed(user, env) {
  const ids = new Set(splitList(env.STUDIO_ADMIN_IDS));
  const emails = new Set(splitList(env.ALLOWED_EMAILS).map((email) => email.toLowerCase()));
  if (typeof user.id === 'string' && ids.has(user.id)) return true;
  const email = typeof user.email === 'string' ? user.email.toLowerCase() : '';
  if (email && emails.has(email)) return true;
  const role = user.app_metadata && typeof user.app_metadata.role === 'string'
    ? user.app_metadata.role
    : '';
  return role === 'studio';
}

function originAllowed(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  const host = request.headers.get('Host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function authorize(request, env) {
  if (!originAllowed(request)) return { status: 403, error: 'Not allowed.' };
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return { status: 401, error: 'Authentication required.' };
  const token = header.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) return { status: 401, error: 'Authentication required.' };

  const base = String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const apiKey = env.SUPABASE_ANON_KEY || '';
  if (!base || !apiKey) {
    return { status: 503, error: 'Studio sign-in is not configured on this server.' };
  }

  let response;
  try {
    response = await fetch(`${base}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: apiKey,
      },
    });
  } catch {
    return { status: 503, error: 'Studio sign-in is not configured on this server.' };
  }
  if (!response.ok) return { status: 401, error: 'Authentication required.' };
  const user = await response.json().catch(() => null);
  if (!user || typeof user.id !== 'string') return { status: 401, error: 'Authentication required.' };
  if (!isAllowed(user, env)) return { status: 403, error: 'Not allowed.' };
  return { user };
}

function proofId(value) {
  if (typeof value !== 'string') return '';
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(value)) return '';
  return value;
}

function randomId() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function expiryMs(meta, uploaded) {
  const explicit = Date.parse(meta?.expiresAt || '');
  if (!Number.isNaN(explicit)) return explicit;
  const created = Date.parse(meta?.createdAt || '');
  if (!Number.isNaN(created)) return created + RETENTION_MS;
  if (uploaded instanceof Date && !Number.isNaN(uploaded.getTime())) return uploaded.getTime() + RETENTION_MS;
  return null;
}

function isExpired(meta, uploaded, now = Date.now()) {
  const expires = expiryMs(meta, uploaded);
  return expires !== null && expires <= now;
}

async function readJsonLimited(request) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(declared) && declared > MAX_BYTES) return { error: 'too_large' };
  if (!request.body) return { error: 'invalid' };

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel();
        return { error: 'too_large' };
      }
      chunks.push(value);
    }
  } catch {
    return { error: 'invalid' };
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { value: JSON.parse(new TextDecoder().decode(merged)) };
  } catch {
    return { error: 'invalid' };
  }
}

function validateProofHtml(html) {
  if (typeof html !== 'string') return 'invalid';
  const trimmed = html.trim();
  if (!trimmed.startsWith('<!DOCTYPE html>')) return 'invalid';
  if (!trimmed.includes('id="stage"')) return 'invalid';
  if (trimmed.includes('\u0000')) return 'invalid';
  if (new TextEncoder().encode(trimmed).byteLength > MAX_BYTES) return 'too_large';
  return '';
}

async function storeProof(request, env, url) {
  const auth = await authorize(request, env);
  if (auth.status) return jsonResponse({ error: auth.error }, auth.status);

  const parsed = await readJsonLimited(request);
  if (parsed.error === 'too_large') return jsonResponse({ error: 'Proof file exceeds 15 MB limit.' }, 413);
  if (parsed.error) return jsonResponse({ error: 'Invalid proof payload.' }, 400);

  const body = parsed.value || {};
  const html = typeof body.html === 'string' ? body.html.trim() : '';
  const verdict = validateProofHtml(html);
  if (verdict === 'too_large') return jsonResponse({ error: 'Proof file exceeds 15 MB limit.' }, 413);
  if (verdict) return jsonResponse({ error: 'Invalid proof HTML payload.' }, 400);

  const bytes = new TextEncoder().encode(html);
  const id = randomId();
  const key = `proofs/${id}.html`;
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + RETENTION_MS).toISOString();
  const template = String(body.template || body.config || '').slice(0, 40);

  await env.PROOFS_BUCKET.put(key, bytes, {
    httpMetadata: {
      contentType: 'text/html; charset=utf-8',
      cacheControl: 'private, no-store',
    },
    customMetadata: {
      title: String(body.title || '').slice(0, 120),
      artist: String(body.artist || '').slice(0, 120),
      template,
      createdAt,
      expiresAt,
    },
  });

  return jsonResponse({
    ok: true,
    id,
    url: `${url.origin}/p/${id}`,
    sizeBytes: bytes.byteLength,
    expiresAt,
    expiresInDays: 45,
  });
}

async function listProofs(request, env, origin) {
  const auth = await authorize(request, env);
  if (auth.status) return jsonResponse({ error: auth.error }, auth.status);

  const proofs = [];
  let cursor;
  do {
    const page = await env.PROOFS_BUCKET.list({ prefix: 'proofs/', cursor, limit: 200 });
    for (const obj of page.objects) {
      const match = obj.key.match(/^proofs\/([a-zA-Z0-9_-]{1,80})\.html$/);
      if (!match) continue;
      const meta = obj.customMetadata || {};
      if (isExpired(meta, obj.uploaded)) {
        await env.PROOFS_BUCKET.delete(obj.key);
        continue;
      }
      proofs.push({
        id: match[1],
        title: meta.title || '',
        artist: meta.artist || '',
        template: meta.template || meta.config || '',
        createdAt: meta.createdAt || (obj.uploaded instanceof Date ? obj.uploaded.toISOString() : ''),
        expiresAt: meta.expiresAt || '',
        sizeBytes: obj.size,
        url: `${origin}/p/${match[1]}`,
      });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  proofs.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return jsonResponse({
    ok: true,
    email: auth.user.email || '',
    proofs,
  });
}

async function deleteProof(request, env, id) {
  const auth = await authorize(request, env);
  if (auth.status) return jsonResponse({ error: auth.error }, auth.status);
  const safeId = proofId(id);
  if (!safeId) return jsonResponse({ error: 'Proof not found.' }, 404);
  await env.PROOFS_BUCKET.delete(`proofs/${safeId}.html`);
  return jsonResponse({ ok: true, id: safeId });
}

function expiredPageHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Proof Link Expired — Mended Heart Music</title>
<style>
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center;
    background: #0a0a0b; color: #f2f2f2; text-align: center; padding: 24px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  .card { max-width: 440px; border: 1px solid rgba(255,255,255,0.16); padding: 32px 26px; }
  .eyebrow { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #8e8e93; }
  h1 { font-size: 22px; margin: 12px 0; font-weight: 600; }
  p { font-size: 13px; color: #8e8e93; line-height: 1.5; }
  a { color: #0d0d0d; background: #f2f2f2; text-decoration: none; display: inline-block; margin-top: 18px; padding: 10px 16px; font-weight: 700; letter-spacing: 0.08em; font-size: 12px; }
</style>
</head>
<body>
  <div class="card">
    <div class="eyebrow">Ray Azul Studio × Mended Heart Music</div>
    <h1>Proof link not found or expired</h1>
    <p>Client proof links are removed after 45 days. Ask your producer for a fresh link.</p>
    <a href="/">Back to studio</a>
  </div>
</body>
</html>`;
}

function proofHeaders(obj) {
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', PROOF_CSP);
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('Cache-Control', 'private, no-store');
  return headers;
}

async function serveProof(request, env, id) {
  const safeId = proofId(id);
  if (!safeId) {
    return new Response(expiredPageHtml(), {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  }

  const key = `proofs/${safeId}.html`;
  const obj = await env.PROOFS_BUCKET.get(key);
  if (!obj) {
    return new Response(expiredPageHtml(), {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  }

  const meta = obj.customMetadata || {};
  if (isExpired(meta, obj.uploaded)) {
    await env.PROOFS_BUCKET.delete(key);
    return new Response(expiredPageHtml(), {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  }

  return new Response(request.method === 'HEAD' ? null : obj.body, {
    status: 200,
    headers: proofHeaders(obj),
  });
}

function spaPath(pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.replace(/\/+$/, '');
  return pathname || '/';
}

function serveSpa(request, env) {
  const url = new URL(request.url);
  if (spaPath(url.pathname) === '/') return env.ASSETS.fetch(request);
  url.pathname = '/index.html';
  return env.ASSETS.fetch(new Request(url, {
    method: request.method,
    headers: request.headers,
  }));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if ((pathname === '/api/proofs' || pathname === '/api/share') && request.method === 'POST') {
      try {
        return await storeProof(request, env, url);
      } catch (err) {
        return jsonResponse({ error: err?.message || 'Failed to store proof.' }, 500);
      }
    }

    if (pathname === '/api/proofs' && request.method === 'GET') {
      try {
        return await listProofs(request, env, url.origin);
      } catch (err) {
        return jsonResponse({ error: err?.message || 'Failed to list proofs.' }, 500);
      }
    }

    if (pathname.startsWith('/api/proofs/') && request.method === 'DELETE') {
      try {
        return await deleteProof(request, env, pathname.slice('/api/proofs/'.length));
      } catch (err) {
        return jsonResponse({ error: err?.message || 'Failed to delete proof.' }, 500);
      }
    }

    if (pathname.startsWith('/api/proofs')) {
      return jsonResponse({ error: 'Not found.' }, 404);
    }

    if (pathname.startsWith('/p/') && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveProof(request, env, pathname.slice(3));
    }

    if ((request.method === 'GET' || request.method === 'HEAD') && SPA_PATHS.has(spaPath(pathname))) {
      return serveSpa(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
