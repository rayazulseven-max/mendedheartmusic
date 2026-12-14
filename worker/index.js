/**
 * Cloudflare Worker for mhm.rayazul.com (Mended Heart Music / 221 Street 3D Proof Studio)
 * - POST /api/share -> uploads self-contained 3D client proof HTML to R2 (mhm-proofs, 45-day auto-expire)
 * - GET  /p/:id     -> serves the live interactive 3D proof directly from R2
 * - All other paths -> serves the Vite studio app from static ASSETS (dist/)
 */

const MAX_BYTES = 24 * 1024 * 1024; // 24 MB safety limit

function slugify(str) {
  return (str || 'proof')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'proof';
}

function randomCode(len = 6) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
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
    background: radial-gradient(circle at 50% 40%, #1b2230 0%, #0d1016 60%, #07080b 100%);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: #eef1f6; text-align: center; padding: 24px;
  }
  .card {
    max-width: 440px; background: rgba(18,21,28,0.88);
    border: 1px solid rgba(230,211,163,0.22); border-radius: 16px;
    padding: 32px 26px; box-shadow: 0 20px 50px rgba(0,0,0,0.5);
  }
  .eyebrow { font-size: 11px; letter-spacing: 0.2em; color: #d4a85c; font-weight: 700; text-transform: uppercase; }
  h1 { font-size: 21px; color: #E6D3A3; margin: 10px 0 10px; }
  p { font-size: 13.5px; color: #9aa3b2; line-height: 1.55; margin: 0 0 20px; }
  a {
    display: inline-block; background: #E6D3A3; color: #121418;
    text-decoration: none; font-weight: 700; font-size: 13px;
    padding: 10px 18px; border-radius: 9px;
  }
</style>
</head>
<body>
  <div class="card">
    <div class="eyebrow">Mended Heart Music &bull; 3D Proof Studio</div>
    <h1>Proof Link Not Found or Expired</h1>
    <p>Client proof links are automatically removed after 45 days. Please contact your producer or designer for a fresh proof link.</p>
    <a href="/">Open 3D Proof Studio</a>
  </div>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    // 1. Upload a new client proof to R2
    if (pathname === '/api/share' && request.method === 'POST') {
      try {
        const contentLen = Number(request.headers.get('content-length') || 0);
        if (contentLen > MAX_BYTES) {
          return jsonResponse({ error: 'Proof file exceeds 24 MB limit.' }, 413);
        }

        const body = await request.json();
        const html = typeof body?.html === 'string' ? body.html : '';
        if (!html || !html.trim().startsWith('<!DOCTYPE html>')) {
          return jsonResponse({ error: 'Invalid proof HTML payload.' }, 400);
        }

        const encoder = new TextEncoder();
        const bytes = encoder.encode(html);
        if (bytes.byteLength > MAX_BYTES) {
          return jsonResponse({ error: 'Proof file exceeds 24 MB limit.' }, 413);
        }

        const slug = slugify(body.title || body.artist || 'proof');
        const id = `${slug}-${randomCode(6)}`;
        const key = `proofs/${id}.html`;

        await env.PROOFS_BUCKET.put(key, bytes, {
          httpMetadata: {
            contentType: 'text/html; charset=utf-8',
            cacheControl: 'public, max-age=3600',
          },
          customMetadata: {
            title: String(body.title || '').slice(0, 120),
            artist: String(body.artist || '').slice(0, 120),
            config: String(body.config || '').slice(0, 40),
            createdAt: new Date().toISOString(),
          },
        });

        const shareUrl = `${url.origin}/p/${id}`;
        return jsonResponse({
          ok: true,
          id,
          url: shareUrl,
          sizeBytes: bytes.byteLength,
          expiresInDays: 45,
        });
      } catch (err) {
        return jsonResponse({ error: err?.message || 'Failed to store proof.' }, 500);
      }
    }

    // 2. Serve a shared 3D proof directly from R2
    if (pathname.startsWith('/p/') && (request.method === 'GET' || request.method === 'HEAD')) {
      const id = pathname.slice(3).replace(/[^a-zA-Z0-9_-]/g, '');
      if (!id) {
        return new Response(expiredPageHtml(), {
          status: 404,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }

      const obj = await env.PROOFS_BUCKET.get(`proofs/${id}.html`);
      if (!obj) {
        return new Response(expiredPageHtml(), {
          status: 404,
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }

      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set('Content-Type', 'text/html; charset=utf-8');
      headers.set('X-Robots-Tag', 'noindex, nofollow');
      return new Response(request.method === 'HEAD' ? null : obj.body, { status: 200, headers });
    }

    // 3. Static Studio app assets (dist/)
    return env.ASSETS.fetch(request);
  },
};
