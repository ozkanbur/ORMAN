# ETB sevkiyatları: Kadir'in tablosundan otomatik eşitleme

Bu betik Google'ın sunucusunda, sizin Google hesabınızla çalışır. Kadir'in **STOK TAKİP Kayıtlar** tablosunu 15 dakikada bir okur.
Tabloda bir değişiklik varsa Depo takip uygulamasındaki **ETB sevkiyatları** verisini günceller. Bu iş için kimsenin sayfayı açması gerekmez.

- Yeni satırlar eklenir. Değişen hücreler güncellenir. Tablodan silinen satırlar uygulamadan da silinir.
- Tek seferde çok satır kaybolursa (satırların dörtte birinden fazlası ve en az 10 satır), betik hiçbir satırı silmez ve günlüğe uyarı yazar. Tablo yanlışlıkla boşaltılırsa uygulamadaki veri korunur.
- TC kimlik numaraları uygulamaya **yazılmaz** ("Ad Soyad (TC)" yalnız "Ad Soyad" olarak gelir).
- Tablo değişmediyse Firebase'e hiç istek gitmez.
- Kaynak tablodur: uygulamada elle yapılan bir düzeltme, tablo bir sonraki değiştiğinde tablodaki hâline döner.

## Gerekenler

1. Betiği kuran Google hesabı Kadir'in tablosunu açabilmeli. Tablo bu hesapla paylaşılmış olmalı.
2. Aynı hesap Firebase projesinde (**orman-erp**) Sahip ya da Düzenleyici olmalı. Kontrol etmek için: Firebase konsolu → ⚙ Proje ayarları → Kullanıcılar ve izinler.

## Kurulum (bir kez, yaklaşık 5 dakika)

1. <https://script.google.com> adresinde **Yeni proje** açın. Adını "ORMAN sevkiyat eşitleme" yapın.
2. Sol menüdeki ⚙ **Proje Ayarları** sayfasında **"appsscript.json" manifest dosyasını düzenleyicide göster** kutusunu işaretleyin.
3. Sol menüden **Düzenleyici**ye (`<>`) dönün:
   - `appsscript.json` dosyasının içini silin ve bu klasördeki `appsscript.json` dosyasının içeriğini yapıştırın.
   - `Kod.gs` dosyasının adını `Kurulum.gs` yapın. İçini silin ve bu klasördeki `Kurulum.gs` içeriğini yapıştırın.
   - **+** → **Komut dosyası** ile `Esitle` adında yeni bir dosya açın. İçine bu klasördeki `Esitle.gs` içeriğini yapıştırın.
4. `Kurulum.gs` dosyasının başındaki `TABLO_ID: ""` satırında tırnakların arasına Kadir'in tablosunun kimliğini yazın. Kimlik, tablonun adresinde `/d/` ile `/edit` arasındaki uzun yazıdır. Kaydedin (Ctrl+S).
5. Üstteki işlev listesinden **kur** işlevini seçip **Çalıştır**'a basın. Google izin isteyecek:
   - Hesabınızı seçin.
   - "Google bu uygulamayı doğrulamadı" uyarısı çıkarsa **Gelişmiş** → **ORMAN sevkiyat eşitleme (güvenli değil) sayfasına git** deyin. Uyarı, betiği sizin yazdığınız için çıkar.
   - İstenen izinler: tablolarınıza erişmek (betik yalnız okur), Firebase verisine yazmak, internete istek göndermek ve zamanlayıcı kurmak. **İzin ver** deyin.
6. Alttaki **Yürütme günlüğü**'nde `Eşitlendi: tabloda … satır` ve `Kuruldu: her 15 dakikada bir …` satırlarını görmelisiniz. Uygulamada **ETB sevkiyatları** sayfasının üstünde "STOK TAKİP tablosundan otomatik güncelleniyor" notu çıkar.

Durdurmak için işlev listesinden **durdur** işlevini çalıştırın. Bu, yalnız zamanlayıcıyı kaldırır ve veriye dokunmaz. Aralığı değiştirmek için `AYAR.DAKIKA` değerini değiştirip **kur** işlevini yeniden çalıştırın.

Betik hata verirse Google size e-posta gönderir (zamanlayıcı hataları için varsayılan ayar). Geçmiş çalışmaları sol menüdeki **Yürütmeler** sayfasında görebilirsiniz.

## Hata alırsanız

- **`Firestore 403 … PERMISSION_DENIED`**: Betiği kuran hesabın Firebase projesinde yetkisi yoktur. Yukarıdaki *Gerekenler* 2. maddeye bakın.
- **`Firestore 403 … SERVICE_DISABLED` ya da "Cloud Firestore API has not been used in project …"**: Betiğin kendi Google Cloud projesi Firestore'u kullanamıyordur. Betiği Firebase projesine bağlayın:
  1. Firebase konsolu → ⚙ Proje ayarları → Genel sekmesinde **Proje numarası**nı kopyalayın.
  2. Apps Script → ⚙ Proje Ayarları → **Google Cloud Platform (GCP) Projesi** → **Projeyi değiştir** seçeneğine bu numarayı yazın.
  3. **kur** işlevini yeniden çalıştırın.
  Google, OAuth izin ekranının ayarlanmasını isterse Google Cloud konsolunda orman-erp projesinin "OAuth izin ekranı" sayfasını açın. Kullanıcı türünü **Harici** seçin, uygulama adı ve e-posta yazıp kaydedin. Uygulama "Test" durumundaysa kendi hesabınızı test kullanıcısı olarak ekleyin.
- **`Dosyada şu sütunlar bulunamadı`**: Kadir tablodaki sütun başlıklarını değiştirmiş demektir. Betik veriye dokunmaz. Başlıklar düzelince kendiliğinden devam eder.
- **`AYAR.TABLO_ID boş`**: Kurulumun 4. adımını yapın.

## Geliştirenler için: Esitle.gs dosyasını yeniden üretmek

`Esitle.gs`, sitedeki `js/hesaplar/sevkiyat.js` ve `js/core/chunk.js` dosyalarından üretilir. Böylece tablo, uygulamadaki **Dosyadan yükle** ile aynı kurallarla okunur.
Bu dosyalar değişirse:

```
unzip -q site.zip -d site
npx esbuild apps-script/kaynak/esitle.js --bundle --format=iife --global-name=ESITLE --target=es2017 --charset=utf8 --outfile=/tmp/esitle.js
```

Çıkan dosyanın başına `Esitle.gs` içindeki iki yorum satırını ekleyip `Esitle.gs` yerine koyun. `site/` klasörünü depoya eklemeyin.
