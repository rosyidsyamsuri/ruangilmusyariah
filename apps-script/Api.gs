/*****************************************************************
 API JSON untuk tampilan baru (GitHub + Cloudflare).
 File BARU di proyek Apps Script. Tidak mengubah/menghapus fungsi lama.
 Dipanggil hanya oleh Cloudflare Worker, bukan langsung oleh pembaca.
*****************************************************************/

// Bentuk data artikel yang dikirim ke tampilan
function pub_(x) {
  return { slug: x.slug, title: x.title, excerpt: x.excerpt, label: x.label, date: x.date, ts: x.ts, views: x.views };
}

function api_(p) {
  let out;
  try {
    const label = APP.LABELS.indexOf(p.label) >= 0 ? p.label : '';
    const q = String(p.q || '').trim().slice(0, 100);

    if (p.action === 'list') {
      const all = allPosts_(), counts = {};
      APP.LABELS.forEach(function (l) { counts[l] = all.filter(function (x) { return x.label === l; }).length; });
      out = {
        total: all.length,
        counts: counts,
        posts: all.filter(function (x) { return !label || x.label === label; }).map(pub_)
      };

    } else if (p.action === 'article') {
      const m = allPosts_().filter(function (x) { return x.slug === String(p.slug || ''); })[0];
      if (!m) {
        out = { notFound: true };
      } else {
        let html, partial = false;
        try { html = articleHtml_(m); }
        catch (e) { html = '<p>Artikel belum dapat dimuat. Coba muat ulang halaman.</p>'; partial = true; }
        out = { post: pub_(m), html: html };
        if (partial) out.partial = true;
      }

    } else if (p.action === 'hit') {
      out = { views: hit(String(p.slug || '')) };

    } else if (p.action === 'search') {
      const r = search_(q, label, allPosts_());
      out = { smart: r.smart, pending: r.pending, posts: r.posts.map(pub_) };

    } else if (p.action === 'ai') {
      out = aiSearch(q, label);

    } else {
      out = { error: 'action tidak dikenal' };
    }
  } catch (err) {
    out = { error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
