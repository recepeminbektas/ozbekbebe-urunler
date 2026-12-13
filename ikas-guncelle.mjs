/* =====================================================================
   ÖZBEK BEBE · ikas'TAN ÜRÜN GÜNCELLEME
   ---------------------------------------------------------------------
   ikas mağazasının herkese açık ürün sayfalarını okur ve sitenin ürün
   bilgisini yazar. Anahtar ya da şifre gerekmez. İki yerde çalışır:

   - GitHub'da, her 30 dakikada bir kendiliğinden (.github/workflows/ikas.yml).
     ikas-urunler.json dosyasını yazar. Site açılırken bu dosyayı okur,
     yani Netlify'a yeniden yükleme gerekmez.
   - Bilgisayarda, ikas-guncelle.bat ile. ozbek-bebe/js/ikas-urunler.js
     dosyasını yazar. Site GitHub'a ulaşamazsa bu yedeği kullanır.

   Ne yapar?
   - ikas'ta olup sitede olmayan ürünleri siteye ekler.
   - Aynı ürünün renklerini (ikas'ta ayrı ürün olarak duran) tek üründe
     toplar. Renk adını ürün fotoğrafından ve açıklamasından bulur.
   - Sitedeki bütün ürünlerin fiyatını, bedenlerini ve biten bedenlerini
     ikas'takiyle aynı yapar.
   - ikas'tan silinen ya da satıştan kaldırılan ürünü sitede gizler.
   - Bir şey ters giderse dosyaya dokunmaz, site eski haliyle kalır.
   - manken klasöründeki gerçek çocuk görsellerini (araclar/manken-yap.py
     hazırlar) siteye bildirir; site bunları kabinde, kartta, podyumda gösterir.

   Bulunan renk adı ya da kategori yanlışsa aşağıdaki DUZELT bölümüne
   ikas ürün adresinin son kısmını yazıp doğrusunu verin. Örnek:
     "cupcake-nakisli-2li-kiz-takim": { renk: "Mercan", renkKodu: "#E8505B" },
     "little-champ-baskili-2li-takim": { kategori: ["esofman-takim"], cinsiyet: "erkek" },
     "panda-nakis-2li-erkek-cocuk-takim": { manken: false },   (gerçek çocuk görselini gösterme)
   GitHub'da bu dosyayı açıp kalem simgesiyle düzenleyebilirsiniz; kaydedince
   güncelleme kendiliğinden yeniden çalışır.
   ===================================================================== */
const DUZELT = {
};

/* Sitenin adresi. Alan adı değişince burayı da değiştirin. GitHub'daki
   güncelleme, sitedeki elle yazılmış ürünleri (js/urunler.js) buradan okur. */
const SITE_ADRESI = 'https://ozbekbebe.netlify.app';

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const KOK = path.dirname(fileURLToPath(import.meta.url));
const GITHUB = process.argv.includes('--github') || !!process.env.GITHUB_ACTIONS;
const SITE = path.join(KOK, '..', 'ozbek-bebe');
const CIKTI = GITHUB ? path.join(KOK, 'ikas-urunler.json') : path.join(SITE, 'js', 'ikas-urunler.js');
const IMG = 'https://cdn.myikas.com/images/10ebde6d-11ad-4bdc-9d4a-599ff317e707/';
const SADECE_BAK = process.argv.includes('--bak');   // dosya yazmadan sonucu gösterir
const ZORLA = process.argv.includes('--yaz');        // değişiklik olmasa da yeniden yazar

/* ---------- sitedeki elle yazılmış ürünler ---------- */
let urunlerKod = null;
if (GITHUB) { try { urunlerKod = await getir(SITE_ADRESI.replace(/\/+$/, '') + '/js/urunler.js'); } catch (e) { hata('Sitenin ürün listesi okunamadı: ' + e.message); } }
else if (fs.existsSync(path.join(SITE, 'js', 'urunler.js'))) urunlerKod = fs.readFileSync(path.join(SITE, 'js', 'urunler.js'), 'utf8');
if (!urunlerKod) hata('Sitenin ürün listesi (js/urunler.js) bulunamadı.');
const ctx = { window: {} };
vm.runInNewContext(urunlerKod, ctx);
const AYAR = ctx.window.AYARLAR || {};
const ELDEN = ctx.window.URUNLER || [];
if (!ELDEN.length) hata('Sitenin ürün listesi boş göründü.');
const MAGAZA = String(AYAR.magaza || '').replace(/\/+$/, '');
if (!/^https:\/\//.test(MAGAZA)) hata('urunler.js içinde magaza adresi bulunamadı.');
function oncekiOku() {
  try {
    const t = fs.readFileSync(CIKTI, 'utf8');
    if (GITHUB) return JSON.parse(t);
    const c = { window: {} }; vm.runInNewContext(t, c); return c.window.IKAS || null;
  } catch { return null; }
}
const ONCEKI = oncekiOku();
/* gerçek çocuk fotoğrafından hazırlanmış manken görselleri (manken/manken.json) */
const MANKEN = (() => { try { return JSON.parse(fs.readFileSync(path.join(KOK, 'manken', 'manken.json'), 'utf8')); } catch { return {}; } })();
const slugOf = l => String(l || '').replace(/^https?:\/\/[^/]+/, '').split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');
const tabanSlug = s => s.replace(/-\d+$/, '');

/* ---------- yardımcılar ---------- */
function hata(m) { console.error('\nHATA: ' + m + '\nSitedeki ürünler değiştirilmedi.'); process.exit(1); }
const trKucuk = s => String(s || '').toLocaleLowerCase('tr');
const sade = s => trKucuk(s).replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/î/g, 'i');
const yaziyaCevir = html => String(html || '')
  .replace(/<\/(p|h[1-6]|li|div)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, '’').replace(/&[a-z]+;/g, ' ')
  .split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

async function getir(url, tur = 'text', deneme = 3) {
  for (let i = 1; i <= deneme; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'OzbekBebeSite-Guncelleme/1.0', 'Accept-Language': 'tr' }, signal: AbortSignal.timeout(25000) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return tur === 'buf' ? Buffer.from(await r.arrayBuffer()) : await r.text();
    } catch (e) { if (i === deneme) throw new Error(url + ' okunamadı (' + e.message + ')'); await new Promise(z => setTimeout(z, 1500 * i)); }
  }
}
async function sirayla(liste, n, is) {
  const out = new Array(liste.length); let k = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (k < liste.length) { const i = k++; out[i] = await is(liste[i], i); } }));
  return out;
}

/* ---------- 1. ikas'taki ürün adresleri (site haritası) ---------- */
async function urunAdresleri() {
  const adresler = new Set(), gezilen = new Set();
  async function gez(url) {
    if (gezilen.has(url)) return; gezilen.add(url);
    const xml = await getir(url); if (!xml) return;
    const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1].replace(/&amp;/g, '&'));
    if (/<sitemapindex/i.test(xml)) { for (const l of locs) if (/product/i.test(l)) await gez(l); return; }
    locs.forEach(l => { const s = slugOf(l); if (s) adresler.add(s); });
  }
  await gez(MAGAZA + '/products.xml');
  if (!adresler.size) await gez(MAGAZA + '/sitemap.xml');
  return [...adresler];
}

/* ---------- 2. bir ürün sayfasını oku ---------- */
async function urunOku(slug) {
  const html = await getir(MAGAZA + '/' + slug);
  if (!html) return null;
  /* ikas ürün bilgisini sayfaya gömer: eski yapı __NEXT_DATA__, Aralık 2026'dan beri __IKAS_DATA__ */
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  const k = m ? null : html.match(/<script id="__IKAS_DATA__"[^>]*>\s*window\.__IKAS_DATA__\s*=\s*([\s\S]*?);?\s*<\/script>/);
  if (!m && !k) throw new Error(slug + ' sayfasında ürün bilgisi yok (ikas sayfa yapısını değiştirmiş olabilir).');
  const P = m ? JSON.parse(m[1])?.props?.pageProps?.pageSpecificData : JSON.parse(k[1])?.pageSpecificData;
  if (!P || !P.name || !Array.isArray(P.variants)) return null;
  if (P.deleted) return null;
  const varyant = P.variants.filter(v => !v.deleted && v.isActive !== false);
  if (!varyant.length) return null;
  const tipler = (P.variantTypes || []).map(t => t.variantType).filter(Boolean);
  const bedenTip = tipler.find(t => /beden|yaş|yas|size|ay\b/i.test(t.name)) || (tipler.length === 1 && !/renk|color/i.test(tipler[0].name) ? tipler[0] : null);
  const renkTip = tipler.find(t => /renk|color|colour/i.test(t.name));
  const degerAdi = (v, tip) => { if (!tip) return null; const d = (v.variantValues || []).find(x => (tip.values || []).some(y => y.id === x.id)); return d ? d.name.trim() : null; };
  const stok = v => (v.stocks || []).reduce((a, s) => a + (s.stockCount || 0), 0);
  const satilir = v => v.sellIfOutOfStock || stok(v) > 0;
  const fiyatOf = v => { const p = (v.prices || [])[0] || {}; const f = +p.sellPrice || 0, d = +p.discountPrice || 0; return { fiyat: f, indirimli: d && d < f ? d : null, eder: d && d < f ? d : f }; };
  const fotolar = v => [...(v.images || [])].filter(i => !i.isVideo).sort((a, b) => (a.order || 0) - (b.order || 0)).map(i => i.imageId).filter(Boolean);

  /* renk varyantı varsa her renk ayrı, yoksa ürünün tamamı tek renk */
  const gruplar = new Map();
  varyant.forEach(v => { const r = degerAdi(v, renkTip) || ''; if (!gruplar.has(r)) gruplar.set(r, []); gruplar.get(r).push(v); });
  const sira = bedenTip ? (bedenTip.values || []).map(x => x.name.trim()) : [];
  const renkler = [...gruplar].map(([renk, vs]) => {
    const bedenler = bedenTip ? sira.filter(b => vs.some(v => degerAdi(v, bedenTip) === b)) : ['Standart'];
    const tukenen = bedenler.filter(b => !vs.some(v => (bedenTip ? degerAdi(v, bedenTip) === b : true) && satilir(v)));
    const enUcuz = vs.map(fiyatOf).sort((a, b) => a.eder - b.eder)[0];
    return { renkVaryant: renk || null, bedenler, tukenen, fiyat: enUcuz.fiyat, indirimli: enUcuz.indirimli, fotolar: fotolar(vs.find(v => (v.images || []).length) || vs[0]) };
  });
  return {
    slug, id: P.id, ad: String(P.name).replace(/\s+/g, ' ').trim(),
    kategoriler: (P.categories || []).map(c => String(c.name || '').trim()).filter(Boolean),
    aciklama: yaziyaCevir(P.description), renkler,
  };
}

/* ---------- 3. fotoğraftan giysi rengi (JPEG, ek program gerekmez) ---------- */
function jpegBloklar(buf) {
  /* sadece her 8x8 bloğun ortalama rengi okunur (DC katsayısı); düz ve aşamalı JPEG */
  let i = 2, fr = null, dri = 0, prog = false; const q = {}, hd = {}, ha = {};
  const huff = (cnt, sym) => { const mn = [], mx = [], vp = []; let c = 0, k = 0; for (let l = 1; l <= 16; l++) { const n = cnt[l - 1]; if (n) { vp[l] = k; mn[l] = c; c += n; k += n; mx[l] = c - 1; } else mx[l] = -1; c <<= 1; } return { mn, mx, vp, sym }; };
  const sonrakiTarama = () => {
    while (i < buf.length - 4) {
      if (buf[i] !== 0xFF) { i++; continue; }
      const m = buf[i + 1]; i += 2;
      if (m === 0xD8 || m === 0x01 || m === 0x00 || (m >= 0xD0 && m <= 0xD7)) continue;
      if (m === 0xFF) { i--; continue; }
      if (m === 0xD9) return null;
      const len = buf.readUInt16BE(i), seg = buf.subarray(i + 2, i + len);
      if (m === 0xDB) { let p = 0; while (p < seg.length) { const pq = seg[p] >> 4, tq = seg[p] & 15; p++; const t = []; for (let k = 0; k < 64; k++) { t.push(pq ? seg.readUInt16BE(p) : seg[p]); p += pq ? 2 : 1; } q[tq] = t; } }
      else if (m === 0xC4) { let p = 0; while (p < seg.length) { const tc = seg[p] >> 4, th = seg[p] & 15; p++; const cnt = [...seg.subarray(p, p + 16)]; p += 16; const n = cnt.reduce((a, b) => a + b, 0); (tc ? ha : hd)[th] = huff(cnt, seg.subarray(p, p + n)); p += n; } }
      else if (m === 0xC0 || m === 0xC1 || m === 0xC2) { prog = m === 0xC2; fr = { h: seg.readUInt16BE(1), w: seg.readUInt16BE(3), c: [] }; for (let k = 0; k < seg[5]; k++) { const o = 6 + k * 3; fr.c.push({ id: seg[o], hs: seg[o + 1] >> 4, vs: seg[o + 1] & 15, tq: seg[o + 2] }); } }
      else if (m >= 0xC3 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) throw new Error('desteklenmeyen JPEG');
      else if (m === 0xDD) dri = seg.readUInt16BE(0);
      else if (m === 0xDA) { i += len; return seg; }
      i += len;
    }
    return null;
  };
  let pos = 0, bb = 0, bc = 0;
  const bit = () => { if (!bc) { if (pos >= buf.length) return 0; const b = buf[pos]; if (b === 0xFF) { if (buf[pos + 1] === 0) pos += 2; else return 0; } else pos++; bb = b; bc = 8; } bc--; return (bb >> bc) & 1; };
  const dec = h => { let c = bit(); for (let l = 1; l <= 16; l++) { if (h.mx[l] !== -1 && c <= h.mx[l]) return h.sym[h.vp[l] + c - h.mn[l]]; c = (c << 1) | bit(); } throw new Error('JPEG bozuk'); };
  const oku = s => { let v = 0; for (let k = 0; k < s; k++) v = (v << 1) | bit(); return v; };
  const uzat = (v, s) => v < (1 << (s - 1)) ? v - (1 << s) + 1 : v;
  let hm = 1, vm2 = 1, mx = 0, my = 0, seg;
  const blok = (c, idx, al, acAtla) => {
    const t = dec(hd[c.td]); c.p += t ? uzat(oku(t), t) : 0;
    c.dc[idx] = (c.p * (1 << al)) * q[c.tq][0];
    if (acAtla) for (let k = 1; k < 64;) { const rs = dec(ha[c.ta]), r = rs >> 4, s = rs & 15; if (!s) { if (r === 15) { k += 16; continue; } break; } k += r; oku(s); k++; }
  };
  const yeniden = (n, cs) => { if (dri && n && n % dri === 0) { bc = 0; while (pos < buf.length - 1 && !(buf[pos] === 0xFF && buf[pos + 1] >= 0xD0 && buf[pos + 1] <= 0xD7)) pos++; pos += 2; cs.forEach(c => { c.p = 0; }); } };
  while ((seg = sonrakiTarama())) {
    if (!fr) throw new Error('JPEG okunamadı');
    if (!mx) { hm = Math.max(...fr.c.map(c => c.hs)); vm2 = Math.max(...fr.c.map(c => c.vs)); mx = Math.ceil(fr.w / (8 * hm)); my = Math.ceil(fr.h / (8 * vm2)); fr.c.forEach(c => { c.bw = mx * c.hs; c.bh = my * c.vs; c.dc = new Float32Array(c.bw * c.bh); }); }
    const ns = seg[0], cs = [];
    for (let k = 0; k < ns; k++) { const c = fr.c.find(x => x.id === seg[1 + k * 2]); c.td = seg[2 + k * 2] >> 4; c.ta = seg[2 + k * 2] & 15; c.p = 0; cs.push(c); }
    const ss = seg[1 + 2 * ns], ah = seg[3 + 2 * ns] >> 4, al = seg[3 + 2 * ns] & 15;
    pos = i; bb = 0; bc = 0;
    if (!prog || (ss === 0 && ah === 0)) {
      let n = 0;
      if (ns === 1) { const c = cs[0], cw = Math.ceil(Math.ceil(fr.w * c.hs / hm) / 8), ch = Math.ceil(Math.ceil(fr.h * c.vs / vm2) / 8); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { yeniden(n, cs); blok(c, y * c.bw + x, prog ? al : 0, !prog); n++; } }
      else for (let y = 0; y < my; y++) for (let x = 0; x < mx; x++) { yeniden(n, cs); for (const c of cs) for (let by = 0; by < c.vs; by++) for (let bx = 0; bx < c.hs; bx++) blok(c, (y * c.vs + by) * c.bw + x * c.hs + bx, prog ? al : 0, !prog); n++; }
      cs.forEach(c => { c.tamam = true; });
    }
    if (fr.c.every(c => c.tamam)) break;
    i = pos; while (i < buf.length - 1 && !(buf[i] === 0xFF && buf[i + 1] !== 0 && !(buf[i + 1] >= 0xD0 && buf[i + 1] <= 0xD7))) i++;
  }
  if (!fr || !fr.c.every(c => c.tamam)) throw new Error('JPEG okunamadı');
  const Y = fr.c[0], bw = Math.ceil(fr.w / 8), bh = Math.ceil(fr.h / 8), px = [];
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const v = c => c.dc[Math.floor(y * c.vs / vm2) * c.bw + Math.floor(x * c.hs / hm)] / 8 + 128;
    const L = Y.dc[y * Y.bw + x] / 8 + 128;
    if (fr.c.length < 3) { px.push([L, L, L]); continue; }
    const cb = v(fr.c[1]) - 128, cr = v(fr.c[2]) - 128;
    px.push([L + 1.402 * cr, L - 0.344136 * cb - 0.714136 * cr, L + 1.772 * cb].map(z => Math.max(0, Math.min(255, z))));
  }
  return { px, bw, bh };
}
const lab = ([r, g, b]) => {
  const l = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = l(r), G = l(g), B = l(b);
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const X = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), Yy = f(R * 0.2126 + G * 0.7152 + B * 0.0722), Z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * Yy - 16, 500 * (X - Yy), 200 * (Yy - Z)];
};
const fark = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ort = l => [0, 1, 2].map(k => l.reduce((a, x) => a + x[k], 0) / l.length);
const hex = rgb => '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

function giysiRengi(buf) {
  const { px, bw, bh } = jpegBloklar(buf);
  const at = (x, y) => px[y * bw + x];
  const kenar = [];
  for (let x = 0; x < bw; x++) for (const y of [0, 1, 2, bh - 3, bh - 2]) kenar.push(lab(at(x, y)));
  for (let y = 0; y < bh; y++) for (const x of [0, 1, bw - 2, bw - 1]) kenar.push(lab(at(x, y)));
  const zemin = ort(kenar);
  const aday = [];
  for (let y = Math.round(bh * 0.30); y < Math.round(bh * 0.62); y++) for (let x = Math.round(bw * 0.30); x < Math.round(bw * 0.70); x++) {
    const rgb = at(x, y), L = lab(rgb); if (fark(L, zemin) < 14) continue; aday.push({ rgb, L });
  }
  if (aday.length < 12) return null;
  const kutu = new Map();
  aday.forEach(a => { const k = a.L.map(v => Math.round(v / 12)).join(); if (!kutu.has(k)) kutu.set(k, []); kutu.get(k).push(a); });
  const enCok = [...kutu.values()].sort((a, b) => b.length - a.length)[0];
  const merkez = ort(enCok.map(a => a.L));
  const yakin = aday.filter(a => fark(a.L, merkez) < 16);
  return hex(ort(yakin.map(a => a.rgb)));
}

/* renk adları: ad, ton, açıklamada aranacak kelime */
const RENKLER = [
  ['Beyaz', '#F6F5F2', 'beyaz'], ['Ekru', '#EFE6D6', 'ekru'], ['Krem', '#EEDDC0', 'krem'], ['Bej', '#D6BF9E', 'bej'],
  ['Vizon', '#A8927C', 'vizon'], ['Kahverengi', '#6E4C36', 'kahve'], ['Hardal', '#D2A12E', 'hardal'], ['Sarı', '#F3D046', 'sari'],
  ['Turuncu', '#EE8A34', 'turuncu'], ['Somon', '#F4A88E', 'somon'], ['Mercan', '#EC5560', 'mercan'], ['Kırmızı', '#CC1F2B', 'kirmizi'],
  ['Bordo', '#7C1F34', 'bordo'], ['Gül Kurusu', '#B66E7A', 'gul kurusu'], ['Toz Pembe', '#F5C6D3', 'toz pembe'], ['Pembe', '#F09AB0', 'pembe'],
  ['Fuşya', '#E23F7E', 'fusya'], ['Lila', '#C2A8DC', 'lila'], ['Mor', '#64347F', 'mor'], ['Bebe Mavisi', '#B7D4EE', 'bebe mavisi'],
  ['Mavi', '#5A8FCB', 'mavi'], ['Saks Mavi', '#1F5FB8', 'saks'], ['Lacivert', '#23304F', 'lacivert'], ['Turkuaz', '#3CB4C0', 'turkuaz'],
  ['Mint', '#B7DFCD', 'mint'], ['Yeşil', '#3F8D4F', 'yesil'], ['Haki', '#6E6A3E', 'haki'], ['Gri', '#C6C6CA', 'gri'],
  ['Füme', '#6B6C70', 'fume'], ['Siyah', '#262628', 'siyah'],
].map(([ad, ton, kelime]) => ({ ad, ton, kelime, L: lab(hexRgb(ton)) }));

function renkAdi(ton, metin, kullanilan) {
  const L = lab(hexRgb(ton)), m = ' ' + sade(metin).replace(/[^a-z0-9]+/g, ' ') + ' ';
  const sirali = RENKLER.map(r => ({ r, d: fark(L, r.L) })).sort((a, b) => a.d - b.d);
  const yazida = sirali.find(x => x.d < 26 && m.includes(' ' + x.r.kelime + ' ') && !kullanilan.has(x.r.ad));
  return (yazida || sirali.find(x => !kullanilan.has(x.r.ad)) || sirali[0]).r.ad;
}

/* ---------- kategori, cinsiyet, etiket, açıklama ---------- */
function kategoriBul(ad, kategoriler) {
  const s = ' ' + sade([ad, ...kategoriler].join(' ')) + ' ';
  const takim = /takim|\b\d\s?(li|lu)\b|ikili|uclu|\bset\b|\d parca/.test(s);
  const tek = [[/hastane/, 'hastane-cikis'], [/mevlut/, 'mevlut'], [/patikli/, 'patikli-tulum'], [/zibin/, 'zibin-body'], [/pijama/, 'pijama-takim'],
    [/uyku tulum/, 'uyku-tulumu'], [/salopet/, 'salopet'], [/elbise/, 'gunluk-elbise'], [/jile/, 'jile'], [/tulum/, 'tulum'], [/mayo|bikini/, 'mayo-bikini'],
    [/kaban/, 'kaban'], [/sisme/, 'sisme-yelek'], [/yagmurluk/, 'yagmurluk'], [/mont/, 'mont'], [/ceket/, 'ceket'], [/yelek/, 'yelek'],
    [/hirka/, 'hirka'], [/kazak|triko/, 'kazak'], [/sweat/, 'sweatshirt'], [/gomlek/, 'gomlek'], [/bluz/, 'bluz'], [/body/, 'body'], [/tisort|t-shirt/, 'tisort'],
    [/esofman alti|jogger/, 'esofman-alti'], [/kot/, 'kot'], [/pantolon/, 'pantolon'], [/tayt/, 'tayt'], [/sort/, 'sort'], [/etek/, 'etek'],
    [/corap/, 'soket'], [/ayakkabi/, 'spor-ayakkabi'], [/bere|sapka/, 'sapka-bere']];
  if (takim) {
    const ana = /pijama/.test(s) ? 'pijama-takim' : /esofman/.test(s) ? 'esofman-takim' : /triko|kazak/.test(s) ? 'triko-takim' : /hastane/.test(s) ? 'hastane-cikis' : /yazlik|sortlu/.test(s) ? 'yazlik-takim' : 'gunluk-takim';
    const ek = [[/mont/, 'mont'], [/ceket/, 'ceket'], [/yelek/, 'yelek']].filter(([r]) => r.test(s)).map(x => x[1]);
    return [ana, ...ek.filter(e => e !== ana)];
  }
  const b = tek.find(([r]) => r.test(s));
  return [b ? b[1] : 'gunluk-takim'];
}
function cinsiyetBul(ad, kategoriler) {
  const s = ' ' + sade([ad, ...kategoriler].join(' ')) + ' ', k = / kiz /.test(s), e = / erkek /.test(s);
  return k && !e ? 'kiz' : e && !k ? 'erkek' : 'unisex';
}
function etiketBul(metin) {
  const s = sade(metin);
  if (/sardonlu/.test(s) && /3 iplik/.test(s)) return 'İçi Şardonlu 3 İplik';
  if (/3 iplik/.test(s)) return '3 İplik';
  if (/2 iplik/.test(s)) return '2 İplik';
  if (/%\s?100 pamuk|yuzde 100 pamuk/.test(s)) return '%100 Pamuk';
  if (/triko/.test(s)) return 'Triko';
  return null;
}
function aciklamaYap(satirlar, ad) {
  const ayni = t => sade(t).replace(/[^a-z0-9]/g, '') === sade(ad).replace(/[^a-z0-9]/g, '');
  const baslik = t => t.length < 60 && !/[.!?]$/.test(t);
  const paragraf = satirlar.filter(t => !baslik(t) && !ayni(t));
  if (!paragraf.length) return null;
  const cumleler = t => t.match(/[^.!?]+[.!?]+/g) || [t];
  let metin = '';
  for (const c of cumleler(paragraf[0])) { if ((metin + c).length > 380 && metin) break; metin += c; }
  const detay = paragraf.slice(1).map(p => cumleler(p)[0].trim()).filter(c => c.length > 20 && c.length < 170 && !/mükemmel|ideal|harika|vazgeçilmez|kusursuz|en iyi/i.test(c)).slice(0, 4);
  const kumasC = paragraf.join(' ').match(/[^.!?]*(\d\s?iplik|pamuk|şardon|penye|polar|kadife|triko|organik)[^.!?]*[.!?]/i);
  const a = { metin: metin.trim() };
  if (detay.length) a.detay = detay;
  if (kumasC && kumasC[0].length < 160) a.kumas = kumasC[0].trim();
  return a;
}

/* ---------- aynı ürünün renklerini bul ---------- */
const kokler = ad => sade(ad).replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(t => t && !['ve', 'ile', 'icin', 'cocuk', 'ozbek', 'bebe'].includes(t)).map(t => t.replace(/(li|lu)$/, '').slice(0, 5) || t);
function benzer(a, b) { const A = new Set(kokler(a)), B = new Set(kokler(b)); const k = [...A].filter(x => B.has(x)).length; return k / (A.size + B.size - k || 1); }

/* ===================================================================== */
async function calis() {
  console.log('ikas mağazası okunuyor: ' + MAGAZA);
  const adresler = await urunAdresleri();
  if (adresler.length < 1) hata('ikas mağazasında ürün listesi bulunamadı.');
  console.log(adresler.length + ' ürün sayfası bulundu, okunuyor...');
  const okunan = (await sirayla(adresler, 4, async s => { try { return await urunOku(s); } catch (e) { return { hata: e.message }; } }));
  const hatali = okunan.filter(x => x && x.hata);
  /* bir ürün bile okunamazsa hiçbir şey değiştirilmez (yoksa o ürün sitede yanlışlıkla gizlenirdi) */
  if (hatali.length) hata(hatali.length + ' ürün okunamadı, biraz sonra tekrar deneyin. İlki: ' + hatali[0].hata);
  const ikas = okunan.map((x, i) => x && !x.hata ? Object.assign(x, { sira: i }) : null).filter(Boolean);   // sira: ikas'taki eklenme sırası
  const bySlug = Object.fromEntries(ikas.map(p => [p.slug, p]));

  /* önceki güncellemede bulunan renkler aynı kalsın (fotoğraf ölçümü her seferinde tekrarlanmasın) */
  const onceki = {};
  if (ONCEKI) { (ONCEKI.yeni || []).forEach(u => u.renkler.forEach(r => { onceki[slugOf(r.link)] = r; })); Object.values(ONCEKI.ekRenkler || {}).flat().forEach(r => { onceki[slugOf(r.link)] = r; }); }

  /* elle yazılan ürünlerin bağlı olduğu ikas adresleri */
  const eldenSlug = new Map();
  ELDEN.forEach(u => (u.renkler || []).forEach(r => { const s = slugOf(r.link); if (s) eldenSlug.set(s, u); }));

  /* güncelleme tablosu: her ikas adresi için fiyat ve bedenler */
  const urunler = {};
  ikas.forEach(p => { const r = p.renkler[0]; urunler[p.slug] = { fiyat: r.fiyat, indirimli: r.indirimli, bedenler: r.bedenler, tukenen: r.tukenen }; });

  /* sitede olmayan ikas ürünleri: önce elle yazılmış bir ürünün yeni rengi mi diye bak */
  const ekRenkler = {}, yeniler = [];
  for (const p of ikas) {
    if (eldenSlug.has(p.slug)) continue;
    const r0 = p.renkler[0];
    const sahip = ELDEN.find(u => (u.renkler || []).some(r => tabanSlug(slugOf(r.link)) === tabanSlug(p.slug)))
      || ELDEN.find(u => benzer(u.ad, p.ad) >= 0.8 && Math.abs((u.indirimli || u.fiyat) - (r0.indirimli || r0.fiyat)) < 1);
    if (sahip) (ekRenkler[sahip.kod] = ekRenkler[sahip.kod] || []).push(p);
    else yeniler.push(p);
  }
  /* yeni ürünleri renk gruplarına ayır */
  const grup = [];
  yeniler.forEach(p => {
    const r0 = p.renkler[0], e = r0.indirimli || r0.fiyat;
    const g = grup.find(g => g.some(q => tabanSlug(q.slug) === tabanSlug(p.slug) || (benzer(q.ad, p.ad) >= 0.75 && Math.abs((q.renkler[0].indirimli || q.renkler[0].fiyat) - e) < 1 && q.kategoriler.join() === p.kategoriler.join())));
    if (g) g.push(p); else grup.push([p]);
  });

  /* renk ölç ve ad ver */
  const renkYap = async (p, kullanilan) => {
    const d = DUZELT[p.slug] || {}, o = onceki[p.slug];
    const out = [];
    for (const r of p.renkler) {
      let ad = d.renk || r.renkVaryant || (o && !d.renkKodu && o.ad) || null, kod = d.renkKodu || (o && o.kod) || null;
      if (!kod && r.fotolar[0]) { try { const b = await getir(IMG + r.fotolar[0] + '/image_540.jpg', 'buf'); kod = b && giysiRengi(b); } catch (e) { console.log('  uyarı: ' + p.slug + ' renk ölçülemedi (' + e.message + ')'); } }
      if (!kod) { const k = RENKLER.find(x => (' ' + sade(p.aciklama.join(' ')) + ' ').includes(' ' + x.kelime + ' ')); kod = k ? k.ton : '#D9CFC4'; }
      if (!ad) ad = renkAdi(kod, p.ad + ' ' + p.aciklama.join(' '), kullanilan);
      kullanilan.add(ad);
      out.push({ ad, kod, link: p.slug, fotolar: r.fotolar.length ? r.fotolar : [], tukenen: r.tukenen });
    }
    return out;
  };
  for (const [kod, liste] of Object.entries(ekRenkler)) {
    const u = ELDEN.find(x => x.kod === kod), kul = new Set(u.renkler.map(r => r.ad)), out = [];
    for (const p of liste) out.push(...await renkYap(p, kul));
    ekRenkler[kod] = out;
  }
  const yeni = [];
  for (const g of grup) {
    const ilk = g.find(p => !/-\d+$/.test(p.slug)) || g[0], d = DUZELT[ilk.slug] || {}, kul = new Set(), renkler = [];
    for (const p of g) renkler.push(...await renkYap(p, kul));
    const bedenler = [...new Set(g.flatMap(p => p.renkler.flatMap(r => r.bedenler)))];
    const r0 = ilk.renkler[0], hepsi = g.map(p => p.aciklama.join(' ')).join(' ');
    let kod = tabanSlug(ilk.slug); while (ELDEN.some(u => u.kod === kod) || yeni.some(u => u.kod === kod)) kod += '-x';
    const u = {
      ad: d.ad || ilk.ad, kod, kategori: d.kategori || kategoriBul(ilk.ad, ilk.kategoriler), cinsiyet: d.cinsiyet || cinsiyetBul(ilk.ad, ilk.kategoriler),
      bedenler, fiyat: r0.fiyat, indirimli: r0.indirimli, etiket: d.etiket !== undefined ? d.etiket : etiketBul(hepsi), renkler, ikas: true,
    };
    renkler.forEach(r => { r.tukenen = [...new Set([...r.tukenen, ...bedenler.filter(b => !bySlug[r.link].renkler[0].bedenler.includes(b))])]; });
    const a = aciklamaYap(ilk.aciklama, ilk.ad); if (a) u.aciklama = a;
    if (!u.etiket) delete u.etiket;
    Object.defineProperty(u, 'sira', { value: Math.max(...g.map(p => p.sira)) });
    yeni.push(u);
  }
  yeni.sort((a, b) => b.sira - a.sira);   // en son eklenen ürün en başta

  /* ---------- özet ---------- */
  const tl = v => v == null ? '-' : v.toLocaleString('tr-TR') + ' TL';
  console.log('\n' + ikas.length + ' ürün okundu.');
  if (yeni.length) { console.log('\nSiteye eklenecek yeni ürünler:'); yeni.forEach(u => console.log('  + ' + u.ad + '  ' + tl(u.indirimli || u.fiyat) + '\n      renkler: ' + u.renkler.map(r => r.ad + ' ' + r.kod + ' (' + r.link + ')').join(', ') + '\n      kategori: ' + u.kategori.join(', ') + ', ' + ({ kiz: 'kız', erkek: 'erkek', unisex: 'kız ve erkek' })[u.cinsiyet])); console.log('  Renk adı ya da kategori yanlışsa ikas-guncelle.mjs içindeki DUZELT bölümüne yazın.'); }
  for (const [kod, rs] of Object.entries(ekRenkler)) console.log('  + ' + ELDEN.find(u => u.kod === kod).ad + ' ürününe yeni renk: ' + rs.map(r => r.ad).join(', '));
  const degisen = [];
  ELDEN.forEach(u => {
    const vs = (u.renkler || []).map(r => urunler[slugOf(r.link)]).filter(Boolean);
    if (!vs.length) { degisen.push('  - ' + u.ad + ': ikas\'ta yok, sitede gizlenecek'); return; }
    const v = vs[0];
    if (v.fiyat !== u.fiyat || (v.indirimli || null) !== (u.indirimli || null)) degisen.push('  * ' + u.ad + ': fiyat ' + tl(u.indirimli || u.fiyat) + ' -> ' + tl(v.indirimli || v.fiyat));
    (u.renkler || []).forEach(r => {
      const x = urunler[slugOf(r.link)]; if (!x) { degisen.push('  - ' + u.ad + ' / ' + r.ad + ': ikas\'ta yok, bu renk gizlenecek'); return; }
      const once = r.tukenen || [], simdi = x.tukenen;
      const biten = simdi.filter(b => !once.includes(b)), gelen = once.filter(b => !simdi.includes(b) && x.bedenler.includes(b));
      if (biten.length) degisen.push('  * ' + u.ad + ' / ' + r.ad + ': biten beden ' + biten.join(', '));
      if (gelen.length) degisen.push('  * ' + u.ad + ' / ' + r.ad + ': yeniden satışta ' + gelen.join(', '));
      const eksik = x.bedenler.filter(b => !(u.bedenler || []).includes(b)); if (eksik.length) degisen.push('  * ' + u.ad + ' / ' + r.ad + ': yeni beden ' + eksik.join(', '));
    });
  });
  if (degisen.length) { console.log('\nSitedeki ürünlerde ikas\'a göre değişenler:'); degisen.forEach(s => console.log(s)); }
  if (!yeni.length && !Object.keys(ekRenkler).length && !degisen.length) console.log('Sitedeki ürünler ikas ile aynı, yeni ürün yok.');

  if (SADECE_BAK) { console.log('\n(--bak: dosya yazılmadı)'); console.log(JSON.stringify({ yeni, ekRenkler }, null, 1).slice(0, 6000)); return; }
  const manken = {};
  Object.keys(MANKEN).sort().forEach(l => { if (urunler[l] && MANKEN[l].w && (DUZELT[l] || {}).manken !== false) manken[l] = { w: MANKEN[l].w, h: MANKEN[l].h, v: MANKEN[l].v }; });
  if (Object.keys(manken).length) console.log('\nGerçek çocuk görseli olan renkler: ' + Object.keys(manken).length);
  const veri = { urunler, ekRenkler, yeni, manken };
  if (!ZORLA && ONCEKI && JSON.stringify({ urunler: ONCEKI.urunler, ekRenkler: ONCEKI.ekRenkler, yeni: ONCEKI.yeni, manken: ONCEKI.manken || {} }) === JSON.stringify(veri)) {
    console.log('\nÖnceki güncellemeden bu yana değişen bir şey yok, dosya aynı kaldı.'); return;
  }
  const zaman = new Date();
  const govde = JSON.stringify({ zaman: zaman.toISOString(), ...veri }, null, 1).replace(/\n\s*/g, ' ').replace(/ "(?=[a-z0-9-]+": \{ "fiyat")/g, '\n "').replace(/ \{ "ad": "(?=[^"]+", "kod": "[a-z0-9-]+", "kategori")/g, '\n { "ad": "');
  const metin = GITHUB ? govde + '\n'
    : '/* ikas\'tan otomatik gelen ürün bilgileri (GitHub\'a ulaşılamazsa kullanılan yedek).\n   Bu dosyayı ikas-guncelle.bat yazar, elle değiştirmeyin.\n   Son güncelleme: ' + zaman.toLocaleString('tr-TR') + ' */\n' + 'window.IKAS = ' + govde + ';\n';
  fs.writeFileSync(CIKTI + '.yeni', metin); fs.renameSync(CIKTI + '.yeni', CIKTI);
  console.log('\nÜrün bilgisi yazıldı: ' + path.relative(path.join(KOK, '..'), CIKTI).replace(/\\/g, '/'));
}
calis().catch(e => hata(e.message));
