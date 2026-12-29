# Biten istifleri otomatik işaretleme (ortak istif defterinden)

Bu betik Google'ın sunucusunda, sizin Google hesabınızla çalışır. Kadir'in **ORTAK İSTİF DEFTERİ** tablosunun **İSTİFLER** ve **GİDENLER ARŞİVİ** sekmelerini 15 dakikada bir okur (yalnız okur, hiçbir şey yazmaz).
Barkodsuz bir istif defterde "Gitti" ya da "Yarım" olunca Depo takip uygulamasında o istifin satırını günceller:

| Defterde | Uygulamada yazılan |
|---|---|
| Gitti | Stok durumu **GİTTİ**, Kalan adet **0**, Kalan m³ **0**, **Gitti tarihi** (defterin arşiv tarihi) |
| Yarım | Stok durumu **YARIM**, Kalan adet ve Kalan m³ defterdeki gibi |

Çıkış adet ve Çıkış m³ sütunları kalandan kendiliğinden hesaplanır. 2026 istifleri **İstif icmal**'de, 2025 istifleri **Devir istifleri**'nde aranır (`GITTI_AYAR.TABLOLAR`).

## Neye dokunmaz
- Satır silmez, yeni satır açmaz. Yukarıdaki dört alan dışında hiçbir alana yazmaz.
- **Barkodlu istifleri atlar.** Uygulamadaki istif numaraları barkodsuz numaralamadır; barkodlu istifin numarası uygulamada başka bir istife denk gelir.
- Adet ya da m³ uygulamadakiyle tutmayan istifi atlar ve günlüğe yazar.
- **Yalnız ileri gider:** GİTTİ olan istifi YARIM ya da TAM yapmaz, kalanı artırmaz. Defterde bir istif geri dönerse (Gitti → Depoda) uygulamadaki işarete dokunmaz, günlüğe uyarı yazar.
- **Elle düzeltme korunur:** betiğin yazdığı bir değeri (stok durumu, kalan adet, kalan m³, gitti tarihi) uygulamada değiştirirseniz, defterde o istif için yeni bir hareket olana kadar betik o istife dokunmaz.
- Daha önce GİTTİ olan istiflere tarih yazmaz (defterdeki arşiv tarihi o istifler için gerçek gidiş tarihi değil, defterin kuruluş günü).
- Bir turda 30'dan fazla istif değişecekse hiçbir şey yazmaz ve hata verir; Google size e-posta atar.
- Biri o sırada uygulamada aynı pakete yazıyorsa o turu atlar, 15 dakika sonra yeniden dener.

## Gerekenler
1. "ETB'yi ORMAN'e eşitleme" betiği zaten kurulu ve çalışıyor olmalı (aynı izinleri kullanır).
2. ORTAK İSTİF DEFTERİ sizinle paylaşılmış olmalı (şu an paylaşılmış).
3. Sitenin yeni sürümü yayında olmalı ki **Gitti tarihi** sütunu görünsün. Sütun görünmeden önce de betik çalışır; tarih veritabanında durur.

## Kurulum (bir kez, yaklaşık 3 dakika)
1. <https://script.google.com> adresinde **ETB'yi ORMAN'e eşitleme** projesini açın.
2. Sol menüde **Dosyalar** yanındaki **+** → **Komut dosyası**. Adını `IstifGitti` yapın, içini silin ve bu klasördeki `IstifGitti.gs` dosyasının içeriğini yapıştırın. Kaydedin (Ctrl+S).
3. Üstteki işlev listesinden **gittiDene**'yi seçip **Çalıştır**'a basın. Hiçbir şey yazmaz; alttaki **Yürütme günlüğü**'nde hangi istiflerin değişeceğini listeler. (29 Aralık akşamki kontrolde bu liste 7 istifti, hepsi GİTTİ oluyordu.)
4. Liste doğruysa işlev listesinden **gittiKur**'u seçip **Çalıştır**'a basın. İlk eşitlemeyi yapar ve 15 dakikalık zamanlayıcıyı kurar. Günlükte `Kuruldu:` satırını görmelisiniz.

Yeni izin istenirse **İzin ver** deyin (betik aynı izinleri kullandığı için genelde istenmez).

Durdurmak için **gittiDurdur** işlevini çalıştırın; yalnız zamanlayıcıyı kaldırır, veriye dokunmaz. Sevkiyat eşitlemesi bundan etkilenmez.

## Kadir'den beklenen
Kod değişikliği gerekmez. Yalnız ortak defterdeki **İSTİFLER** ve **GİDENLER ARŞİVİ** sekmelerinin adı ve şu sütun başlıkları aynı kalmalı: `yil`, `numara`, `barkod`, `adet`, `hacim`, `kalanAdet`, `kalanHacim`, `durum` (tarih için `arsivTarihi`). Biri değişirse betik hiçbir şey yazmadan durur ve hata verir.
