# Özbek Bebe · ikas ürün güncellemesi

Bu depo, Özbek Bebe sitesinin ürün bilgisini ikas mağazasından kendiliğinden alır.

- Her 30 dakikada bir ikas mağazasının herkese açık ürün sayfaları okunur.
- Yeni ürün, fiyat, beden ya da stok değiştiyse `ikas-urunler.json` güncellenir ve GitHub Pages'te yayınlanır.
- Site açılırken bu dosyayı okur. Netlify'a yeniden yükleme gerekmez.
- Bir ürün sayfası okunamazsa hiçbir şey değiştirilmez, site eski bilgiyle çalışır.

## Hemen güncellemek

**Actions** sekmesi → **ikas ürünlerini güncelle** → **Run workflow**. Bir iki dakika içinde sitede görünür.

## Renk adı ya da kategori yanlışsa

`ikas-guncelle.mjs` dosyasını açın, kalem simgesine basın ve en üstteki `DUZELT` bölümüne doğrusunu yazın:

```js
const DUZELT = {
  "cupcake-nakisli-2li-kiz-takim": { renk: "Mercan" },
  "little-champ-baskili-2li-takim": { kategori: ["esofman-takim"], cinsiyet: "erkek" },
};
```

Soldaki ad, ürünün ikas adresinin son kısmıdır. Kaydedince güncelleme kendiliğinden yeniden çalışır.

## Alan adı değişirse

`ikas-guncelle.mjs` içindeki `SITE_ADRESI` satırını yeni adresle değiştirin.
