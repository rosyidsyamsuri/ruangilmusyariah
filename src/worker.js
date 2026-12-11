/*
 Worker Ruang Ilmu Syariah
 - /api/*        -> diteruskan ke Apps Script (data tetap di Sheet + Doc), dengan cache
 - /<slug>       -> halaman artikel (judul, deskripsi, dan isi artikel disisipkan agar cepat & pratinjau WhatsApp benar)
 - /admin        -> dialihkan ke Apps Script (admin tidak berubah)
 - /sitemap.xml, /robots.txt
 - selain itu    -> file statis dari folder public/
*/

const TTL = { list: 120, article: 300, search: 120, ai: 600 };
const ACTIONS = { list: 1, article: 1, search: 1, ai: 1, hit: 1 };
const RESERVED = new Set(['admin', 'api', 'sitemap.xml', 'robots.txt']);
const SITE = 'Ruang Ilmu Syariah';
const SITE_DESC = 'Kajian fikih, tanya jawab keislaman, faidah kitab, dan bahasa Arab.';
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|lighthouse/i;

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (path.startsWith('/api/')) return api(req, env, ctx, url);
    if (path === '/admin' || path === '/admin/') return Response.redirect(gas(env) + '?page=admin', 302);
    if (path === '/robots.txt') {
      return new Response('User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ' + env.DOMAIN + '/sitemap.xml\n',
        { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    if (path === '/sitemap.xml') return sitemap(env, ctx, url);

    // tautan lama bergaya Apps Script: /?slug=xxx -> /xxx
    if (path === '/' && url.searchParams.get('slug')) {
      return Response.redirect(url.origin + '/' + encodeURIComponent(url.searchParams.get('slug')), 301);
    }

    if (path === '/') return page(req, env, ctx, url, null);

    const m = path.match(/^\/([^\/.]+)\/?$/);
    if (m && !RESERVED.has(m[1])) {
      let slug;
      try { slug = decodeURIComponent(m[1]); } catch (e) { return env.ASSETS.fetch(req); }
      return page(req, env, ctx, url, slug);
    }
    return env.ASSETS.fetch(req);
  }
};

function gas(env) { return String(env.GAS_URL || '').replace(/\?.*$/, ''); }

/* ---------- ambil data dari Apps Script (dengan cache tepi) ---------- */
async function fromGas(env, ctx, action, params, ttl) {
  const qs = new URLSearchParams(Object.assign({ action: action }, params));
  const cache = caches.default;
  const key = new Request('https://cache.internal/gas?' + qs.toString());
  if (ttl) {
    const hit = await cache.match(key);
    if (hit) return hit.text();
  }
  const res = await fetch(gas(env) + '?' + qs.toString(), {
    redirect: 'follow',
    signal: AbortSignal.timeout(25000)
  });
  const body = await res.text();
  if (!res.ok || body.charAt(0) !== '{') throw new Error('Apps Script ' + res.status);
  if (ttl && body.indexOf('"error"') < 0) {
    ctx.waitUntil(cache.put(key, new Response(body, { headers: { 'cache-control': 'public, max-age=' + ttl } })));
  }
  return body;
}

async function api(req, env, ctx, url) {
  const name = url.pathname.slice(5);
  if (!ACTIONS[name]) return json({ error: 'tidak ada' }, 404);
  const p = url.searchParams, params = {};
  ['slug', 'q', 'label'].forEach(function (k) { if (p.get(k)) params[k] = String(p.get(k)).slice(0, 200); });

  try {
    if (name === 'hit') {
      if (req.method !== 'POST') return json({ error: 'gunakan POST' }, 405);
      if (BOT.test(req.headers.get('user-agent') || '')) return json({ views: null });
      return raw(await fromGas(env, ctx, 'hit', params, 0), 0);
    }
    return raw(await fromGas(env, ctx, name, params, TTL[name]), TTL[name]);
  } catch (e) {
    return json({ error: 'Server data sedang sibuk. Coba lagi sebentar.' }, 502);
  }
}

function raw(body, ttl) {
  return new Response(body, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': ttl ? 'public, max-age=60, s-maxage=' + ttl : 'no-store'
    }
  });
}
function json(o, status) {
  return new Response(JSON.stringify(o), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

/* ---------- halaman (beranda dan artikel) ---------- */
const esc = function (s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
};
// aman disisipkan di dalam <script>
const safeJson = function (o) {
  return JSON.stringify(o)
    .replace(/</g, '\\u003c')
    .split(String.fromCharCode(0x2028)).join('\\u2028')
    .split(String.fromCharCode(0x2029)).join('\\u2029');
};

async function page(req, env, ctx, url, slug) {
  const shell = await env.ASSETS.fetch(new Request(url.origin + '/', req));
  let status = 200, head = '', title = null, pre = null;

  if (slug) {
    try {
      const d = JSON.parse(await fromGas(env, ctx, 'article', { slug: slug }, TTL.article));
      if (d.notFound) {
        status = 404;
        title = 'Tulisan tidak ditemukan — ' + SITE;
        head = '<meta name="robots" content="noindex">';
      } else if (d.post) {
        pre = d;
        const desc = String(d.post.excerpt || SITE_DESC).replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
        const canon = env.DOMAIN + '/' + encodeURIComponent(d.post.slug);
        title = d.post.title + ' — ' + SITE;
        head =
          '<meta name="description" content="' + esc(desc) + '">' +
          '<link rel="canonical" href="' + esc(canon) + '">' +
          '<meta property="og:type" content="article">' +
          '<meta property="og:site_name" content="' + SITE + '">' +
          '<meta property="og:title" content="' + esc(d.post.title) + '">' +
          '<meta property="og:description" content="' + esc(desc) + '">' +
          '<meta property="og:url" content="' + esc(canon) + '">' +
          '<meta name="twitter:card" content="summary">' +
          '<meta name="twitter:title" content="' + esc(d.post.title) + '">' +
          '<meta name="twitter:description" content="' + esc(desc) + '">' +
          '<script>window.__PRE__=' + safeJson(d) + ';</script>';
      }
    } catch (e) { /* Apps Script sibuk: tampilan memuat sendiri lewat /api */ }
  }

  let rw = new HTMLRewriter();
  if (title) rw = rw.on('title', { element(el) { el.setInnerContent(title); } });
  if (head) {
    rw = rw
      .on('meta[name="description"]', { element(el) { el.remove(); } })
      .on('head', { element(el) { el.append(head, { html: true }); } });
  }
  const out = new Response(rw.transform(shell).body, { status: status, headers: shell.headers });
  out.headers.set('content-type', 'text/html; charset=utf-8');
  out.headers.set('cache-control', 'public, max-age=0, s-maxage=60');
  return out;
}

async function sitemap(env, ctx, url) {
  let posts = [];
  try { posts = JSON.parse(await fromGas(env, ctx, 'list', {}, TTL.list)).posts || []; } catch (e) { /* kosong */ }
  const u = function (loc, ts) {
    return '<url><loc>' + esc(loc) + '</loc>' + (ts ? '<lastmod>' + new Date(ts).toISOString().slice(0, 10) + '</lastmod>' : '') + '</url>';
  };
  const xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    u(env.DOMAIN + '/') +
    posts.map(function (p) { return u(env.DOMAIN + '/' + encodeURIComponent(p.slug), p.ts); }).join('') +
    '</urlset>';
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, s-maxage=600' } });
}
