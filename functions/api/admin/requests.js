const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  }
});

const allowedStatuses = new Set(['new', 'contacted', 'completed', 'cancelled']);
const validReference = (value) => typeof value === 'string' && /^HE-[A-Z0-9-]{5,50}$/.test(value);

function originIsValid(request) {
  const origin = request.headers.get('Origin');
  return !origin || origin === new URL(request.url).origin;
}

export async function onRequestGet(ctx) {
  if (!await authorized(ctx.request, ctx.env)) return json({ error: 'Oturum gerekli.' }, 401);
  if (!ctx.env.DB) return json({ error: 'Veritabanı bağlı değil.' }, 503);

  try {
    const rows = await ctx.env.DB.prepare(
      'SELECT reference,name,phone,service,district,neighborhood,address,details,latitude,longitude,status,created_at FROM requests ORDER BY created_at DESC LIMIT 200'
    ).all();
    return json({ requests: rows.results || [] });
  } catch (error) {
    console.error('[Hatay Elektrik] Talepler getirilemedi:', error);
    return json({ error: 'Talepler şu anda getirilemiyor. Veritabanı ayarlarını kontrol edin.' }, 503);
  }
}

export async function onRequestPatch(ctx) {
  if (!await authorized(ctx.request, ctx.env)) return json({ error: 'Oturum gerekli.' }, 401);
  if (!originIsValid(ctx.request)) return json({ error: 'Kaynak doğrulanamadı.' }, 403);
  if (!ctx.env.DB) return json({ error: 'Veritabanı bağlı değil.' }, 503);

  const body = await ctx.request.json().catch(() => null);
  if (!body || !validReference(body.reference) || !allowedStatuses.has(body.status)) {
    return json({ error: 'Geçersiz işlem.' }, 400);
  }

  try {
    await ctx.env.DB.prepare(
      'UPDATE requests SET status = ? WHERE reference = ?'
    ).bind(body.status, body.reference).run();
    return json({ ok: true });
  } catch (error) {
    console.error('[Hatay Elektrik] Talep durumu güncellenemedi:', error);
    return json({ error: 'Talep durumu güncellenemedi. Veritabanı ayarlarını kontrol edin.' }, 503);
  }
}

export async function onRequestDelete(ctx) {
  if (!await authorized(ctx.request, ctx.env)) return json({ error: 'Oturum gerekli.' }, 401);
  if (!originIsValid(ctx.request)) return json({ error: 'Kaynak doğrulanamadı.' }, 403);
  if (!ctx.env.DB) return json({ error: 'Veritabanı bağlı değil.' }, 503);

  const reference = new URL(ctx.request.url).searchParams.get('reference') || '';
  if (!validReference(reference)) return json({ error: 'Geçersiz talep numarası.' }, 400);

  try {
    const result = await ctx.env.DB.prepare(
      'DELETE FROM requests WHERE reference = ?'
    ).bind(reference).run();

    if (!result.meta || result.meta.changes !== 1) {
      return json({ error: 'Talep bulunamadı veya zaten silinmiş.' }, 404);
    }
    return json({ ok: true, deleted: reference });
  } catch (error) {
    console.error('[Hatay Elektrik] Talep silinemedi:', error);
    return json({ error: 'Talep silinemedi. Veritabanı ayarlarını kontrol edin.' }, 503);
  }
}

async function authorized(request, env) {
  if (!env.SESSION_SECRET) return false;
  const cookie = (request.headers.get('Cookie') || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('he_admin='));
  const raw = cookie ? cookie.slice('he_admin='.length) : '';
  if (!raw) return false;

  const separator = raw.lastIndexOf('.');
  if (separator <= 0 || separator === raw.length - 1) return false;
  const payload = raw.slice(0, separator);
  const signature = raw.slice(separator + 1);

  try {
    const expected = await sign(payload, env.SESSION_SECRET);
    if (!safeEqual(signature, expected)) return false;
    const session = JSON.parse(atob(payload));
    return session.sub === 'admin' && Number.isFinite(session.exp) && session.exp > Date.now();
  } catch {
    return false;
  }
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (a.charCodeAt(index) || 0) ^ (b.charCodeAt(index) || 0);
  }
  return difference === 0;
}
