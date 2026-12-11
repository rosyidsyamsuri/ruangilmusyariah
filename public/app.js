/* Ruang Ilmu Syariah: tampilan publik. Data dari /api/* (Worker -> Apps Script). */
(function () {
  'use strict';

  var CFG = {
    LABELS: ['Fikih', 'Tanya Jawab', 'Artikel Islami', 'Kitab', 'Bahasa Arab'],
    FORM_URL: 'https://script.google.com/macros/s/AKfycbwjMHA4MndIAedM3oEbAb_NS3tZNQBk6WGLacvmRHU46FBsVsmCTQHWejtm7jakGrwf/exec',
    SITE: 'Ruang Ilmu Syariah',
    DESC: 'Kajian fikih, tanya jawab keislaman, faidah kitab, dan bahasa Arab.',
    PAGE: 12
  };

  var app = document.getElementById('app');
  var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function qs(name) { return new URLSearchParams(location.search).get(name) || ''; }
  function store(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) {} return null; }

  function api(name, params, method) {
    var q = new URLSearchParams(params || {}).toString();
    return fetch('/api/' + name + (q ? '?' + q : ''), { method: method || 'GET' }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || j.error) throw new Error(j.error || r.status);
        return j;
      });
    });
  }

  function setMeta(title, desc) {
    document.title = title ? title + ' — ' + CFG.SITE : CFG.SITE;
    var m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute('content', desc || CFG.DESC);
  }

  /* ---------- kerangka tetap: menu, tema, tombol atas ---------- */
  function buildChrome() {
    var nav = document.getElementById('nav'), foot = document.getElementById('footNav');
    nav.innerHTML = '<a href="/" data-nav="">Beranda</a>' + CFG.LABELS.map(function (l) {
      return '<a href="/?label=' + encodeURIComponent(l) + '" data-nav="' + esc(l) + '">' + esc(l) + '</a>';
    }).join('');
    foot.innerHTML = '<li><a href="/">Beranda</a></li>' + CFG.LABELS.map(function (l) {
      return '<li><a href="/?label=' + encodeURIComponent(l) + '">' + esc(l) + '</a></li>';
    }).join('');
    document.querySelectorAll('[data-ask]').forEach(function (a) { a.href = CFG.FORM_URL; });
    document.getElementById('yr').textContent = new Date().getFullYear();

    document.getElementById('themeBtn').onclick = function () {
      var d = document.documentElement, n = d.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      d.setAttribute('data-theme', n);
      try { localStorage.setItem('ri_theme', n); } catch (e) {}
    };
    var mb = document.getElementById('menuBtn');
    mb.onclick = function () {
      var o = nav.classList.toggle('open');
      mb.setAttribute('aria-expanded', o ? 'true' : 'false');
    };

    var up = document.createElement('button');
    up.className = 'to-top'; up.type = 'button'; up.setAttribute('aria-label', 'Kembali ke atas');
    up.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15l7-7 7 7"/></svg>';
    up.onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
    document.body.appendChild(up);
    window.addEventListener('scroll', function () {
      up.classList.toggle('show', (window.pageYOffset || document.documentElement.scrollTop || 0) > 400);
    }, { passive: true });
  }

  function markNav(label) {
    document.querySelectorAll('#nav a').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === label);
    });
    document.getElementById('nav').classList.remove('open');
    document.getElementById('menuBtn').setAttribute('aria-expanded', 'false');
  }

  /* ---------- navigasi tanpa muat ulang ---------- */
  function go(url) { history.pushState(null, '', url); route(); window.scrollTo(0, 0); }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute('download')) return;
    var u;
    try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin || u.pathname === '/admin' || /\.[a-z0-9]+$/i.test(u.pathname)) return;
    if (u.hash && u.pathname === location.pathname && u.search === location.search) return;
    e.preventDefault();
    go(u.pathname + u.search);
  });
  window.addEventListener('popstate', route);

  function route() {
    var p = location.pathname.replace(/\/+$/, '');
    if (!p) home(); else article(decodeURIComponent(p.slice(1)));
  }

  /* ---------- daftar artikel ---------- */
  var LIST = null;
  function loadList(render) {
    if (!LIST) {
      try { var s = store('ri_list'); if (s) LIST = JSON.parse(s); } catch (e) {}
    }
    if (LIST) render(LIST);
    return api('list').then(function (d) {
      var changed = !LIST || JSON.stringify(LIST) !== JSON.stringify(d);
      LIST = d;
      try { store('ri_list', JSON.stringify(d)); } catch (e) {}
      if (changed) render(d);
    }).catch(function () {
      if (!LIST) app.innerHTML = '<div class="loading">Data belum bisa dimuat. Coba muat ulang halaman.</div>';
    });
  }

  function clean(t) { return String(t || '').replace(/\*\*|__|^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '').replace(/\s+/g, ' ').trim(); }

  function postCard(p) {
    return '<a class="post" href="/' + encodeURIComponent(p.slug) + '">' +
      '<span class="chip">' + esc(p.label) + '</span>' +
      '<h4>' + esc(p.title) + '</h4>' +
      (p.excerpt ? '<p class="ex">' + esc(clean(p.excerpt)) + '</p>' : '') +
      '<div class="meta"><span>' + esc(p.date) + '</span><span class="views">' + EYE + ' ' + esc(p.views) + ' kali dilihat</span></div>' +
      '</a>';
  }

  function home() {
    var label = qs('label'), q = qs('q').trim().slice(0, 100);
    if (CFG.LABELS.indexOf(label) < 0) label = '';
    markNav(label);
    setMeta(label || (q ? 'Hasil pencarian' : ''), '');

    var hero = (!label && !q)
      ? '<section class="hero"><div class="hero-grid">' +
        '<div><span class="eyebrow">Kutipan Faidah</span>' +
        '<blockquote>&#8220;Barangsiapa yang Allah kehendaki kebaikan padanya, maka Allah akan memberinya pemahaman yang mendalam tentang agama.&#8221;</blockquote>' +
        '<p class="source"><strong>HR. Bukhari &amp; Muslim</strong></p></div>' +
        '<div class="hero-card"><h2>Ada pertanyaan?</h2>' +
        '<p>Punya pertanyaan seputar fikih, agama Islam, atau bahasa Arab? In Syaa Allah akan kami jawab berdasarkan dalil, penjelasan ulama, dan rujukan kitab.</p>' +
        '<a class="btn btn-brass btn-block" href="' + esc(CFG.FORM_URL) + '" target="_blank" rel="noopener">Kirim Pertanyaan</a></div>' +
        '</div></section>'
      : '';

    var pills = '<a class="pill' + (!label ? ' active' : '') + '" href="/">Semua</a>' + CFG.LABELS.map(function (l) {
      return '<a class="pill' + (label === l ? ' active' : '') + '" href="/?label=' + encodeURIComponent(l) + '">' + esc(l) + '</a>';
    }).join('');

    app.innerHTML = hero +
      '<div class="tools">' +
      '<form class="search-box" id="sf" role="search"><input name="q" type="search" maxlength="100" placeholder="Cari fikih, nahwu, faidah, atau artikel..." value="' + esc(q) + '" aria-label="Cari"><button type="submit" aria-label="Cari">' + SEARCH + '</button></form>' +
      '<div class="pills">' + pills + '</div></div>' +
      '<div class="layout"><section>' +
      '<div class="sec-head"><h3>' + esc(label || (q ? 'Hasil pencarian' : 'Tulisan Terbaru')) + '</h3></div>' +
      '<p class="sec-note" id="note" hidden></p>' +
      '<div id="results"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>' +
      '</section>' +
      '<aside class="side">' +
      '<div class="card"><h5>Kategori</h5><ul class="cat-list" id="cats"></ul></div>' +
      '<div class="card"><h5>Kirim Pertanyaan</h5><p>Punya pertanyaan seputar fikih, agama Islam, atau bahasa Arab? In Syaa Allah akan kami jawab berdasarkan dalil, penjelasan ulama, dan rujukan kitab.</p>' +
      '<a class="btn btn-brass btn-block" href="' + esc(CFG.FORM_URL) + '" target="_blank" rel="noopener">Buka Formulir Pertanyaan</a></div>' +
      '<div class="card"><h5>Tentang Ruang Ilmu Syariah</h5><p>Dikelola oleh:</p><ul class="about">' +
      '<li>Alumni Fakultas Syariah Imam Muhammad Ibn Saud</li>' +
      '<li>Alumni Magister Pendidikan Agama Islam</li>' +
      '<li>Guru Fikih tersertifikasi Kementerian Agama RI</li>' +
      '<li>Alumni Sertifikasi Nahwu Tathbiqi oleh Syaikh Dr. Khalid Abdul Aziz</li></ul></div>' +
      '</aside></div>';

    document.getElementById('sf').onsubmit = function (e) {
      e.preventDefault();
      var v = this.q.value.trim();
      go(v ? '/?q=' + encodeURIComponent(v) + (label ? '&label=' + encodeURIComponent(label) : '') : (label ? '/?label=' + encodeURIComponent(label) : '/'));
    };

    var token = {};           // penanda: abaikan hasil lama bila pengguna sudah pindah halaman
    home.token = token;
    var box = document.getElementById('results');

    function cats(counts) {
      document.getElementById('cats').innerHTML = CFG.LABELS.map(function (l) {
        return '<li><a href="/?label=' + encodeURIComponent(l) + '"><span>' + esc(l) + '</span><span>' + esc(counts && counts[l] != null ? counts[l] : 0) + '</span></a></li>';
      }).join('');
    }
    cats(LIST && LIST.counts);

    if (!q) {
      var shown = CFG.PAGE;
      var paint = function (posts) {
        if (!posts.length) { box.innerHTML = '<div class="empty">Belum ada tulisan untuk kategori ini.</div>'; return; }
        var html = posts.slice(0, shown).map(postCard).join('');
        if (posts.length > shown) html += '<button type="button" class="btn btn-outline more" id="more">Tampilkan lebih banyak</button>';
        box.innerHTML = html;
        var more = document.getElementById('more');
        if (more) more.onclick = function () { shown += CFG.PAGE; paint(posts); };
      };
      loadList(function (d) {
        if (home.token !== token) return;
        cats(d.counts);
        paint(d.posts.filter(function (p) { return !label || p.label === label; }));
      });
      return;
    }

    /* pencarian: hasil kata biasa dulu, lalu hasil pintar (Gemini) bila siap */
    var note = document.getElementById('note');
    function showPosts(posts) {
      if (!posts.length) { box.innerHTML = '<div class="empty">Belum ada tulisan untuk kategori atau pencarian ini.</div>'; return; }
      box.innerHTML = posts.map(postCard).join('');
      highlight(box, q);
    }
    function smartNote(on) {
      note.hidden = !on;
      if (on) note.textContent = 'Pencarian cerdas: hasil dicari berdasarkan makna, tidak harus sama persis dengan kata yang diketik.';
    }
    loadList(function (d) { if (home.token === token) cats(d.counts); });
    api('search', { q: q, label: label }).then(function (r) {
      if (home.token !== token) return;
      showPosts(r.posts);
      if (r.smart && r.posts.length) smartNote(true);
      if (r.pending) {
        note.hidden = false; note.textContent = 'Menyusun hasil pintar berdasarkan makna...';
        api('ai', { q: q, label: label }).then(function (a) {
          if (home.token !== token) return;
          if (a && a.ok) { showPosts(a.posts); smartNote(a.posts.length > 0); } else note.hidden = true;
        }).catch(function () { if (home.token === token) note.hidden = true; });
      }
    }).catch(function () {
      if (home.token === token) box.innerHTML = '<div class="empty">Pencarian belum bisa dilakukan. Coba lagi sebentar.</div>';
    });
  }

  /* Penanda kata yang dicari. Harakat Arab dan bentuk alif diabaikan, sama dengan pencarian di server. */
  var STOP = ['apakah', 'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'dengan', 'atau', 'itu', 'ini', 'bagaimana', 'adalah', 'apa', 'kah', 'bolehkah', 'dalam', 'pada', 'saya', 'kita', 'ada', 'tidak', 'jika', 'kalau'];
  var DIA = '[ً-ٰٟـ]*';
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function tokPattern(tok) {
    var out = '';
    Array.from(tok).forEach(function (ch) {
      out += /[آأإا]/.test(ch) ? '[آأإا]' : reEsc(ch);
      if (/[؀-ۿ]/.test(ch)) out += DIA;
    });
    return out;
  }
  function highlight(box, q) {
    var clean = String(q || '').toLowerCase().replace(/[ً-ٰٟـ]/g, '').trim();
    var toks = clean.split(/[^\p{L}\p{N}]+/u).filter(function (w) { return w.length >= 2 && STOP.indexOf(w) < 0; });
    if (!toks.length && clean.length >= 2) toks = [clean];
    if (!toks.length) return;
    toks.sort(function (a, b) { return b.length - a.length; });
    var re = new RegExp(toks.map(tokPattern).join('|'), 'giu'), nodes = [];
    box.querySelectorAll('.post h4, .post p').forEach(function (el) {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
      while ((n = w.nextNode())) nodes.push(n);
    });
    nodes.forEach(function (n) {
      var t = n.nodeValue, last = 0, m, frag = null;
      re.lastIndex = 0;
      while ((m = re.exec(t)) !== null) {
        if (!m[0]) { re.lastIndex++; continue; }
        if (!frag) frag = document.createDocumentFragment();
        if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
        var mk = document.createElement('mark'); mk.className = 'hl'; mk.textContent = m[0];
        frag.appendChild(mk);
        last = m.index + m[0].length;
      }
      if (!frag) return;
      if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
      n.parentNode.replaceChild(frag, n);
    });
  }

  /* ---------- ukuran huruf artikel ---------- */
  var FS = [0.9, 1, 1.15, 1.3, 1.5, 1.7], fsCur = 1;
  try { var fs0 = parseInt(localStorage.getItem('ri_fs'), 10); if (fs0 >= 0 && fs0 < FS.length) fsCur = fs0; } catch (e) {}
  function fsPaint() {
    document.documentElement.style.setProperty('--rs', FS[fsCur]);
    var d = document.getElementById('fsDown'), u = document.getElementById('fsUp');
    if (d) d.disabled = fsCur === 0;
    if (u) u.disabled = fsCur === FS.length - 1;
  }
  function fsSet(n) { fsCur = Math.max(0, Math.min(FS.length - 1, n)); try { localStorage.setItem('ri_fs', fsCur); } catch (e) {} fsPaint(); }
  fsPaint();

  /* ---------- halaman artikel ---------- */
  function article(slug) {
    markNav('');
    var pre = window.__PRE__; window.__PRE__ = null;
    var token = {}; article.token = token;

    if (pre && pre.post && pre.post.slug === slug) { draw(pre); return; }
    app.innerHTML = '<div class="article"><a class="back" href="/">&larr; Kembali ke beranda</a><div class="skel" style="height:44px"></div><div class="skel" style="height:260px"></div></div>';
    setMeta('', '');
    api('article', { slug: slug }).then(function (d) { if (article.token === token) draw(d); })
      .catch(function () {
        if (article.token !== token) return;
        app.innerHTML = '<div class="article"><a class="back" href="/">&larr; Kembali ke beranda</a><h1 class="title">Artikel belum dapat dimuat</h1><p>Coba muat ulang halaman beberapa saat lagi.</p></div>';
      });

    function draw(d) {
      if (d.notFound || !d.post) {
        setMeta('Tulisan tidak ditemukan', '');
        app.innerHTML = '<div class="article"><a class="back" href="/">&larr; Kembali ke beranda</a><h1 class="title">Tulisan tidak ditemukan</h1><p>Tulisan yang Anda cari mungkin sudah dipindah atau dihapus.</p></div>';
        return;
      }
      var p = d.post, link = location.origin + '/' + encodeURIComponent(p.slug);
      var sl = encodeURIComponent(link), st = encodeURIComponent(p.title);
      setMeta(p.title, clean(p.excerpt).slice(0, 200));
      app.innerHTML = '<article class="article">' +
        '<a class="back" href="/">&larr; Kembali ke beranda</a><br>' +
        '<a class="chip" href="/?label=' + encodeURIComponent(p.label) + '">' + esc(p.label) + '</a>' +
        '<h1 class="title">' + esc(p.title) + '</h1>' +
        '<div class="meta"><span>' + esc(p.date) + '</span><span class="views">' + EYE + ' <span><span id="views">' + esc(p.views) + '</span> kali dilihat</span></span></div>' +
        '<div class="font-tools" role="group" aria-label="Ukuran huruf"><span>Ukuran huruf</span>' +
        '<button type="button" id="fsDown" aria-label="Perkecil huruf">A&minus;</button>' +
        '<button type="button" id="fsReset" aria-label="Ukuran huruf normal">A</button>' +
        '<button type="button" id="fsUp" aria-label="Perbesar huruf">A+</button></div>' +
        '<div class="post-full">' + d.html + '</div>' +
        '<div class="share"><span class="share-label">Bagikan:</span>' +
        '<a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(p.title + '\n' + link) + '">WhatsApp</a>' +
        '<a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + sl + '">Facebook</a>' +
        '<a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=' + sl + '&text=' + st + '">Telegram</a>' +
        '<a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=' + st + '&url=' + sl + '">X</a>' +
        '<button class="btn btn-outline btn-sm" type="button" id="copyBtn">Salin tautan artikel</button></div>' +
        '</article>';

      document.getElementById('fsDown').onclick = function () { fsSet(fsCur - 1); };
      document.getElementById('fsUp').onclick = function () { fsSet(fsCur + 1); };
      document.getElementById('fsReset').onclick = function () { fsSet(1); };
      fsPaint();

      document.getElementById('copyBtn').onclick = function () {
        var btn = this;
        function done() { btn.textContent = 'Tautan tersalin'; setTimeout(function () { btn.textContent = 'Salin tautan artikel'; }, 2000); }
        function fallback() {
          var ta = document.createElement('textarea'); ta.value = link; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (e) { window.prompt('Salin tautan ini:', link); }
          document.body.removeChild(ta);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, fallback); else fallback();
      };

      // setiap kali artikel dibuka dihitung satu kunjungan, sama seperti sebelumnya
      api('hit', { slug: p.slug }, 'POST').then(function (r) {
        var v = document.getElementById('views');
        if (r && r.views && v && article.token === token) v.textContent = r.views;
      }).catch(function () {});
    }
  }

  buildChrome();
  route();
})();
