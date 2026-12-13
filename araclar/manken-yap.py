# =====================================================================
#  ÖZBEK BEBE · GERÇEK ÇOCUK FOTOĞRAFINDAN MANKEN GÖRSELİ
#  ---------------------------------------------------------------------
#  ikas'taki kapak fotoğrafında ürünü giymiş çocuk varsa, düz stüdyo
#  zeminini temizleyip sitenin kabininde, ürün kartında ve podyumda
#  kullanılan şeffaf görseli hazırlar. Her şey bu bilgisayarda (ya da
#  GitHub'ın makinesinde) yapılır, fotoğraf hiçbir servise gönderilmez.
#
#  Kullanım (ikas-otomatik klasöründe):
#    python araclar/manken-yap.py <renk-linki> [<renk-linki> ...]
#    python araclar/manken-yap.py <renk-linki> --onizleme <klasör>
#  Renk linki, ikas'taki ürün adresinin son kısmıdır, örneğin
#  panda-nakis-2li-erkek-cocuk-takim. Fotoğraf, ikas-urunler.json'daki
#  ilk fotoğraftır.
#
#    python araclar/manken-yap.py --eksik     (GitHub her çalışmada bunu yapar)
#  --eksik: görseli olmayan ya da fotoğrafı değişen renklerde, sırayla
#  fotoğraflara bakar; düz stüdyo zemininde yüzü görünen ayakta çocuk olan
#  ilk fotoğrafı keser. Askı ya da serili ürün fotoğrafında görsel yapmaz,
#  o rengi "red" diye not eder ve fotoğrafları değişmedikçe tekrar bakmaz.
#
#  Çıktı: manken/<link>-1k.webp, manken/<link>-2k.webp ve
#  manken/manken.json (sitenin okuduğu liste).
#  Bir görseli sitede göstermemek için ikas-guncelle.mjs'teki DUZELT
#  bölümüne  'renk-linki': { manken: false }  yazın.
#  Gerekenler: Python 3, opencv-python-headless, numpy.
# =====================================================================
import json
import os
import sys
import time
import urllib.request

try:
    import cv2
    import numpy as np
except ImportError:      # --kontrol bunlarsız da çalışır
    cv2 = np = None

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = 'https://cdn.myikas.com/images/10ebde6d-11ad-4bdc-9d4a-599ff317e707/'
SURUM = 2             # araç değişince reddedilen renklere yeniden bakılır
CALIS = 1600          # ayırma bu yükseklikte yapılır, sonuç tam boyuta taşınır


def en_buyuk(m):
    n, et, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    if n <= 1:
        return m
    return (et == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)


def disaridan_sil(m, aday):
    """aday piksellerden, fotoğrafın kenarına aday ya da zemin üzerinden bağlananları siler"""
    yol = (aday | (m == 0)).astype(np.uint8)
    n, et = cv2.connectedComponents(yol, connectivity=4)
    dis = set(np.unique(np.concatenate([et[0], et[-1], et[:, 0], et[:, -1]]))) - {0}
    m = m.copy()
    m[aday & np.isin(et, list(dis))] = 0
    return en_buyuk(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))


def kes(im):
    """BGR fotoğraf alır, çocuğun kırpılmış BGRA görselini döndürür"""
    H, W = im.shape[:2]
    sm = cv2.resize(im, (round(W * CALIS / H), CALIS), interpolation=cv2.INTER_AREA)
    h, w = sm.shape[:2]
    lab = cv2.cvtColor(sm, cv2.COLOR_BGR2LAB).astype(np.float32)
    L = lab[..., 0]

    # 1) ilk ayırma: satır satır zemin rengi + GrabCut
    kenar = np.concatenate([lab[:, :20], lab[:, -20:]], axis=1)
    zs = cv2.GaussianBlur(np.median(kenar, axis=1).reshape(h, 1, 3), (1, 61), 0).reshape(h, 3)
    d0 = np.linalg.norm(lab - zs[:, None, :], axis=2)
    chroma = np.hypot(lab[..., 1] - 128, lab[..., 2] - 128)
    mask = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    mask[d0 < 9] = cv2.GC_PR_BGD
    n, et = cv2.connectedComponents((d0 < 6).astype(np.uint8), connectivity=4)
    for e in set(np.unique(np.concatenate([et[0], et[-1], et[:, 0], et[:, -1]]))) - {0}:
        mask[et == e] = cv2.GC_BGD
    mask[:4, :] = cv2.GC_BGD; mask[-4:, :] = cv2.GC_BGD; mask[:, :4] = cv2.GC_BGD; mask[:, -4:] = cv2.GC_BGD
    ust = np.arange(h)[:, None] < h * 0.8
    mask[((chroma > 22) | ((L < 90) & ust)) & (mask != cv2.GC_BGD)] = cv2.GC_FGD
    bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(sm, mask, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
    m = en_buyuk(((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype(np.uint8))

    # 2) zemin plakası: çocuğun dışından ölç, altını çevreden doldur; zeminden fark, gölge, doku
    kaba = cv2.dilate(m, np.ones((15, 15), np.uint8))
    k = 4
    lk = cv2.resize(lab, (w // k, h // k), interpolation=cv2.INTER_AREA)
    mk = cv2.resize(kaba, (w // k, h // k), interpolation=cv2.INTER_NEAREST)
    pl = np.dstack([cv2.inpaint(np.clip(lk[..., c], 0, 255).astype(np.uint8), mk, 9, cv2.INPAINT_TELEA) for c in range(3)]).astype(np.float32)
    pl = cv2.GaussianBlur(cv2.resize(pl, (w, h), interpolation=cv2.INTER_CUBIC), (0, 0), 3)
    dL = L - pl[..., 0]
    dc = np.hypot(lab[..., 1] - pl[..., 1], lab[..., 2] - pl[..., 2])
    fark = np.sqrt((dc * 1.6) ** 2 + dL ** 2)
    golge = (dc < 4) & (dL < -1.5) & (dL > -45)
    ort = cv2.blur(L, (5, 5))
    duz = np.sqrt(np.maximum(cv2.blur(L * L, (5, 5)) - ort * ort, 0)) < 2.5
    ys, _ = np.where(m > 0); ky0, ky1 = ys.min(), ys.max()

    # desen: zeminden belirgin ayrılan küçük noktaların sık olduğu yer kumaştır (beyaz zeminli desenli kumaş)
    guclu = (fark > 14).astype(np.uint8)
    guclu = (guclu & (1 - cv2.morphologyEx(guclu, cv2.MORPH_OPEN, np.ones((15, 15), np.uint8)))).astype(np.float32)
    desen = cv2.blur(guclu, (17, 17)) > 0.08
    zeminsi = ((fark < 4.5) | golge) & duz

    # 3) kenardaki ısırıkları kapat (beyaz kumaş zemine benzediğinde GrabCut yer)
    kap = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
    m[(kap > 0) & (m == 0) & (~zeminsi | desen)] = 1

    # 4) ayak gölgesi: her sütunda zeminden belirgin ayrılan en alt noktanın altındaki gölge
    taban = np.full(w, -1)
    belirgin = (fark > 12) & ~golge & (m > 0)
    for x in np.where(belirgin.any(axis=0))[0]:
        taban[x] = np.where(belirgin[:, x])[0].max()
    alti = np.arange(h)[:, None] > taban[None, :] + 2
    ayak = np.arange(h)[:, None] > ky0 + (ky1 - ky0) * 0.8
    m = disaridan_sil(m, golge & alti & ayak & (m > 0))

    # 5) zemin artıkları: dışarıdan bağlı zemin gibi pikseller ve büyük iç parçalar
    #    beyaz kumaşı da yiyorsa (çok alan gidiyorsa) bu adım atlanır
    dene = disaridan_sil(m, zeminsi & ~desen & (m > 0))
    n, et, st, _ = cv2.connectedComponentsWithStats((zeminsi & ~desen & (dene > 0)).astype(np.uint8), connectivity=4)
    for e in range(1, n):
        if st[e, cv2.CC_STAT_AREA] > h * w * 0.0008:
            dene[et == e] = 0
    dene = en_buyuk(cv2.morphologyEx(dene, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
    kes.artik = 1 - dene.sum() / max(1, m.sum())   # temizlenmesi gereken zemin oranı
    if kes.artik <= 0.06:
        m = dene

    # 6) ayak bölgesinde yerel GrabCut: ayakkabı ve paça kenarını yerel renklerle yeniden ayır
    ys, _ = np.where(m > 0); ky0, ky1 = ys.min(), ys.max()
    ya = int(ky0 + (ky1 - ky0) * 0.72)
    bol = m[ya:].copy()
    kapb = cv2.morphologyEx(bol, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
    ayakkabi = (np.arange(h)[:, None] > ky0 + (ky1 - ky0) * 0.86)[ya:]
    gol = (golge & alti & ayak)[ya:]
    gm = np.full(bol.shape, cv2.GC_PR_BGD, np.uint8)
    gm[(kapb > 0) & ayakkabi & ~gol] = cv2.GC_PR_FGD
    gm[bol > 0] = cv2.GC_PR_FGD
    gm[cv2.erode(bol, np.ones((11, 11), np.uint8)) > 0] = cv2.GC_FGD
    gm[cv2.dilate(kapb, np.ones((41, 41), np.uint8)) == 0] = cv2.GC_BGD
    gm[0, :][bol[0] > 0] = cv2.GC_FGD
    bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(sm[ya:], gm, None, bgd, fgd, 5, cv2.GC_INIT_WITH_MASK)
    yb = ((gm == cv2.GC_FGD) | (gm == cv2.GC_PR_FGD)).astype(np.uint8)
    yb[gol & (bol == 0)] = 0
    yb[(yb > 0) & (bol == 0) & ~ayakkabi] = 0
    m[ya:] = yb
    m = en_buyuk(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))

    # 7) delikler: kumaş gibi görünenleri doldur, zemin gibi görünenleri (kol arası) bırak
    n, et, st, _ = cv2.connectedComponentsWithStats((1 - m).astype(np.uint8), connectivity=4)
    for e in range(1, n):
        x, y, ww, hh, a = st[e]
        if x == 0 or y == 0 or x + ww >= w or y + hh >= h:
            continue
        sec = et == e
        if a < 60 or (a < h * w * 0.003 and np.median(fark[sec]) >= 6):
            m[sec] = 1

    # 8) tam boyuta çıkar, kenarı yumuşat, kırp
    a = cv2.resize(m.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
    a = cv2.GaussianBlur(a, (0, 0), 1.8)
    a = np.clip((a - 0.5) * 1.7 + 0.5, 0, 1)
    ys, xs = np.where(a > 0.5)
    pad = 24
    y0, y1 = max(0, ys.min() - pad), min(H, ys.max() + pad)
    x0, x1 = max(0, xs.min() - pad), min(W, xs.max() + pad)
    return np.dstack([im, (a * 255).astype(np.uint8)])[y0:y1, x0:x1]


_YUZ = None


def cocuk_var_mi(im):
    """Fotoğrafta düz stüdyo zemininde, yüzü görünen ayakta bir çocuk var mı?
    Askıda ya da yere serili ürün fotoğraflarını eler. (evet/hayır, sebep)"""
    global _YUZ
    if _YUZ is None:
        h = cv2.data.haarcascades
        _YUZ = [cv2.CascadeClassifier(h + n) for n in ('haarcascade_frontalface_default.xml',
                                                         'haarcascade_frontalface_alt2.xml',
                                                         'haarcascade_profileface.xml')]
    s = 800 / im.shape[0]
    k = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    H, W = k.shape[:2]
    if not 0.45 <= W / H <= 0.95:
        return False, 'dikey çekim değil'
    # zemin: üst şerit ve yan şeritler tek renk ve açık olmalı
    lab = cv2.cvtColor(k, cv2.COLOR_BGR2LAB).astype(np.float32)
    b = int(H * 0.06)
    kenar = np.concatenate([lab[:b].reshape(-1, 3), lab[:, :b].reshape(-1, 3), lab[:, -b:].reshape(-1, 3)])
    orta = np.median(kenar, axis=0)
    duz = (np.linalg.norm(kenar - orta, axis=1) < 14).mean()
    if duz < 0.8 or orta[0] < 140:
        return False, f'zemin düz değil ({duz:.2f})'
    # yüz: üst kısımda, makul boyda ve ten renginde
    g = cv2.equalizeHist(cv2.cvtColor(k, cv2.COLOR_BGR2GRAY))
    ycc = cv2.cvtColor(k, cv2.COLOR_BGR2YCrCb)
    ten = cv2.inRange(ycc, (60, 135, 80), (255, 175, 130)) > 0
    for c in _YUZ:
        for gg, ters in ((g, False), (cv2.flip(g, 1), True)):
            for (x, y, w, h) in c.detectMultiScale(gg, 1.08, 5, minSize=(H // 18, H // 18)):
                if ters:
                    x = W - x - w
                if not (0.03 * H <= y <= 0.3 * H and 0.06 * H <= h <= 0.22 * H):
                    continue
                ic = ten[y + h // 5:y + h * 4 // 5, x + w // 5:x + w * 4 // 5]
                if ic.size and ic.mean() >= 0.35:
                    return True, 'yüz bulundu'
    return False, 'yüz yok'


def maske_uygun(rgba, H):
    """Kesilen görsel tek parça, boylu ve dik mi?"""
    a = rgba[..., 3] > 128
    alan = a.sum()
    if not alan:
        return False, 'boş'
    n, et, st, _ = cv2.connectedComponentsWithStats(a.astype(np.uint8), 8)
    if st[1:, cv2.CC_STAT_AREA].max() < alan * 0.9:
        return False, 'birden çok parça'
    h, w = rgba.shape[0] - 48, rgba.shape[1] - 48
    if h < H * 0.7:
        return False, 'boy kısa'
    if not 0.2 <= w / h <= 0.8:
        return False, 'oran tuhaf'
    if not 0.3 <= alan / (rgba.shape[0] * rgba.shape[1]) <= 0.75:
        return False, 'doluluk tuhaf'
    return True, 'tamam'


def yaz(yol, im, ayar):
    """cv2.imwrite Windows'ta Türkçe harfli klasörlere yazamaz; kodlayıp Python ile yazar"""
    ok, veri = cv2.imencode(os.path.splitext(yol)[1], im, ayar)
    if not ok:
        raise ValueError('görsel kodlanamadı: ' + yol)
    with open(yol, 'wb') as f:
        f.write(veri.tobytes())


def boyutla(rgba, yuk):
    h, w = rgba.shape[:2]
    if h <= yuk:
        return rgba
    return cv2.resize(rgba, (round(w * yuk / h), yuk), interpolation=cv2.INTER_AREA)


def ikas_renkleri():
    """ikas-urunler.json'daki yeni ürün ve ek renkler: {link: [fotoğraflar]}"""
    with open(os.path.join(KOK, 'ikas-urunler.json'), encoding='utf-8') as f:
        veri = json.load(f)
    renkler = [r for u in veri.get('yeni', []) for r in u.get('renkler', [])]
    renkler += [r for liste in veri.get('ekRenkler', {}).values() for r in liste]
    return {r.get('link', '').rstrip('/').split('/')[-1]: r['fotolar'] for r in renkler if r.get('link') and r.get('fotolar')}


def fotograf_bul(link):
    """ikas-urunler.json'da bu rengin ilk fotoğrafı"""
    return (ikas_renkleri().get(link) or [None])[0]


def bekleyenler(liste):
    """görseli olmayan, fotoğrafı değişen ya da reddedildikten sonra fotoğrafları değişen renkler"""
    out = []
    for link, fotolar in sorted(ikas_renkleri().items()):
        k = liste.get(link) or {}
        if k.get('foto') in fotolar or (k.get('red') == '|'.join(fotolar) and k.get('surum') == SURUM):
            continue
        out.append((link, fotolar))
    return out


def indir(foto, boy=2560):
    url = foto if foto.startswith('http') else IMG + foto + f'/image_{boy}.jpg'
    istek = urllib.request.Request(url, headers={'User-Agent': 'ozbekbebe-manken/1.0'})
    with urllib.request.urlopen(istek, timeout=60) as y:
        veri = np.frombuffer(y.read(), np.uint8)
    im = cv2.imdecode(veri, cv2.IMREAD_COLOR)
    if im is None:
        raise ValueError('fotoğraf okunamadı: ' + url)
    return im


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass
    args = sys.argv[1:]
    klasor = os.path.join(KOK, 'manken')
    liste_yolu = os.path.join(klasor, 'manken.json')
    liste = {}
    if os.path.exists(liste_yolu):
        with open(liste_yolu, encoding='utf-8') as f:
            liste = json.load(f)
    if '--kontrol' in args:          # yalnız kaç renk beklediğini yazar
        print(len(bekleyenler(liste)))
        return
    onizleme = None
    if '--onizleme' in args:
        i = args.index('--onizleme'); onizleme = args[i + 1]; del args[i:i + 2]
    if not args:
        print(__doc__ or 'Kullanım: python araclar/manken-yap.py <renk-linki> ...'); sys.exit(1)
    os.makedirs(klasor, exist_ok=True)
    eksik = '--eksik' in args
    if eksik:
        args = bekleyenler(liste)[:8]          # bir çalışmada en çok 8 renk, kalan sonrakine
    hata = 0
    for link in args:
        if eksik:
            link, fotolar = link
        try:
            if eksik:
                foto, rgba, neden = None, None, ''
                for aday in fotolar[:6]:
                    ok, neden = cocuk_var_mi(indir(aday, 1080))
                    if not ok:
                        continue
                    im = indir(aday)
                    r = kes(im)
                    if kes.artik > 0.12:        # zemin temiz ayrılamadı, sıradaki fotoğrafa geç
                        neden = 'zemin temiz ayrılamadı'
                        continue
                    ok, neden = maske_uygun(r, im.shape[0])
                    if ok:
                        foto, rgba = aday, r
                        break
                if not foto:
                    liste[link] = {'red': '|'.join(fotolar), 'surum': SURUM, 'v': time.strftime('%y%m%d%H%M')}
                    print('Çocuk fotoğrafı yok, atlandı:', link, '-', neden)
                    continue
            else:
                foto = fotograf_bul(link)
                if not foto:
                    raise ValueError('ikas-urunler.json içinde bu link yok (yalnız ikas\'tan gelen yeni ürünler ve renkler)')
                rgba = kes(indir(foto))
            b2, b1 = boyutla(rgba, 2000), boyutla(rgba, 1000)
            for son, g in (('-2k.webp', b2), ('-1k.webp', b1)):
                yaz(os.path.join(klasor, link + son), g, [cv2.IMWRITE_WEBP_QUALITY, 88])
            liste[link] = {'w': int(b2.shape[1]), 'h': int(b2.shape[0]), 'foto': foto, 'v': time.strftime('%y%m%d%H%M')}
            if onizleme:
                os.makedirs(onizleme, exist_ok=True)
                k = b1.astype(np.float32); al = k[..., 3:4] / 255
                z = np.zeros_like(k[..., :3]); z[:] = (227, 238, 246)
                yaz(os.path.join(onizleme, link + '.jpg'), (k[..., :3] * al + z * (1 - al)).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
            print('Hazır:', link, f"{liste[link]['w']}x{liste[link]['h']}")
        except Exception as e:
            hata += 1
            print('Olmadı:', link, '-', e)
            if eksik and not isinstance(e, OSError):   # bağlantı hatası değilse tekrar tekrar deneme
                liste[link] = {'red': '|'.join(fotolar), 'surum': SURUM, 'hata': str(e)[:120], 'v': time.strftime('%y%m%d%H%M')}
    with open(liste_yolu + '.yeni', 'w', encoding='utf-8') as f:
        json.dump(dict(sorted(liste.items())), f, ensure_ascii=False, indent=1)
        f.write('\n')
    os.replace(liste_yolu + '.yeni', liste_yolu)
    sys.exit(1 if hata and not eksik else 0)


if __name__ == '__main__':
    main()
