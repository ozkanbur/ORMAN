// ============================================================================
// ORMAN · Biten istifleri işaretleme (Google Apps Script)
//
// Kadir'in "ORTAK İSTİF DEFTERİ" tablosunu (İSTİFLER ve GİDENLER ARŞİVİ sekmeleri) okur.
// Barkodsuz bir istif defterde "Gitti" ya da "Yarım" olunca Depo takip uygulamasında
// (İstif icmal, 2025 istifleri için Devir istifleri) şunları yazar:
//   • Gitti : Stok durumu = GİTTİ, kalan adet = 0, kalan m³ = 0
//   • Yarım : Stok durumu = YARIM, kalan adet ve kalan m³ defterdeki gibi
//   • Firma / şahıs uygulamada boşsa defterdeki alıcı firma (alanSirket) yazılır. Dolu isme dokunulmaz.
// Çıkış adet ve çıkış m³ uygulamada kalandan kendiliğinden hesaplanır.
// Gitti tarihi yazılmaz: defterde gerçek gidiş tarihi yok. O sütun elle doldurulur.
//
// Güvenlik:
//   • Hiçbir satır silinmez, yeni satır açılmaz. Yalnız yukarıdaki dört alana yazılır.
//   • Barkodlu istifler atlanır. Adet ya da m³ tutmayan istif atlanır ve günlüğe yazılır.
//   • Yalnız ileri gider: GİTTİ olan istif YARIM ya da TAM yapılmaz, kalan artırılmaz.
//   • Elle düzeltme korunur: betiğin yazdığı bir değeri uygulamada değiştirirseniz betik o istife,
//     defterde o istif için yeni bir hareket olana kadar dokunmaz. Firma bir kez yazılır; sonra elle
//     değiştirilse ya da silinse de betik o istifin firmasına bir daha dokunmaz.
//   • Bir seferde AYAR.EN_COK'tan fazla istif değişecekse hiçbir şey yazılmaz, hata verir (Google size e-posta atar).
//   • Biri aynı anda uygulamada yazıyorsa o tur yazılmaz, bir sonraki turda yeniden denenir.
//
// Bu dosya "ETB'yi ORMAN'e eşitleme" projesine ayrı bir dosya olarak eklenir; oradaki izinleri kullanır.
// Kurulum: KURULUM-ISTIF.md
// ============================================================================

var GITTI_AYAR = {
  DEFTER_ID: "1SaOiwnBtcuCaCzrws3skpvN7uqcldnnJEAkuPW8xZLo", // ORTAK İSTİF DEFTERİ (Kadir'in)
  SEKMELER: ["İSTİFLER", "GİDENLER ARŞİVİ"],
  PROJE: "orman-erp",
  // Defterdeki istif yılı → uygulamadaki tablo. 2027'de yıl açılınca buraya satır eklenir.
  TABLOLAR: { "2026": "istifIcmal", "2025": "devirIstifleri" },
  DAKIKA: 15,
  EN_COK: 30,          // bir turda en çok kaç istif değişebilir
  TAM_TUR_DAKIKA: 60   // defter değişmese de bu kadar dakikada bir uygulama yeniden kontrol edilir
};

// ---------------------------------------------------------------- çalıştırılan işlevler

// Bir kez elle çalıştırın: ilk eşitlemeyi yapar ve 15 dakikalık zamanlayıcıyı kurar.
function gittiKur() {
  gittiDurdur();
  gittiEsitle(true);
  ScriptApp.newTrigger("gittiEsitle").timeBased().everyMinutes(GITTI_AYAR.DAKIKA).create();
  Logger.log("Kuruldu: her " + GITTI_AYAR.DAKIKA + " dakikada bir ortak defter kontrol edilecek.");
}

// Zamanlayıcıyı kaldırır. Veriye dokunmaz.
function gittiDurdur() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "gittiEsitle") ScriptApp.deleteTrigger(t); });
}

// Hiçbir şey yazmadan neyin değişeceğini günlüğe yazar. Kurmadan önce bir kez çalıştırın.
function gittiDene() {
  var p = gittiPlan_();
  gittiGunluk_(p, true);
}

function gittiEsitle(zorla) {
  var kilit = LockService.getScriptLock();
  if (!kilit.tryLock(20000)) return;
  try {
    var ozellik = PropertiesService.getScriptProperties();
    var defter = gittiDefterOku_();
    var ozet = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(defter), Utilities.Charset.UTF_8));
    var sonTam = Number(ozellik.getProperty("gittiSonTam") || 0);
    if (zorla !== true && ozellik.getProperty("gittiSonOzet") === ozet && Date.now() - sonTam < GITTI_AYAR.TAM_TUR_DAKIKA * 60000) return;

    var p = gittiPlan_(defter);
    if (p.ozet.gorunur > GITTI_AYAR.EN_COK) {
      gittiGunluk_(p, true);
      throw new Error("Bir seferde " + p.ozet.gorunur + " istif değişecekti (sınır " + GITTI_AYAR.EN_COK + "). Hiçbir şey yazılmadı. Defteri kontrol edin; doğruysa GITTI_AYAR.EN_COK değerini geçici olarak büyütüp gittiEsitle'yi elle çalıştırın.");
    }
    var yaz = GITTI.yazmalar(p.yazilacak, gittiKok_());
    if (yaz.length) {
      try { gittiIstek_("post", "https://firestore.googleapis.com/v1/" + gittiKok_() + ":commit", { writes: yaz }); }
      catch (e) {
        // Aynı anda biri uygulamada yazdıysa paketin sürümü değişmiştir: bu tur atlanır, sonraki turda yeniden okunur.
        if (/FAILED_PRECONDITION|ABORTED/.test(String(e.message))) { Logger.log("Uygulamada aynı anda değişiklik vardı; bir sonraki turda yeniden denenecek."); return; }
        throw e;
      }
    }
    ozellik.setProperty("gittiSonOzet", ozet);
    ozellik.setProperty("gittiSonTam", String(Date.now()));
    gittiGunluk_(p, false);
  } finally { kilit.releaseLock(); }
}

// ---------------------------------------------------------------- yardımcılar

function gittiKok_() { return "projects/" + GITTI_AYAR.PROJE + "/databases/(default)/documents"; }

function gittiDefterOku_() {
  var ss = SpreadsheetApp.openById(GITTI_AYAR.DEFTER_ID);
  return GITTI_AYAR.SEKMELER.map(function (ad) {
    var sh = ss.getSheetByName(ad);
    if (!sh) throw new Error('Ortak defterde "' + ad + '" sekmesi bulunamadı. Hiçbir şey yazılmadı.');
    return { ad: ad, degerler: sh.getDataRange().getDisplayValues() };
  });
}

function gittiPlan_(defter) {
  defter = defter || gittiDefterOku_();
  var mevcut = {};
  Object.keys(GITTI_AYAR.TABLOLAR).forEach(function (y) { var t = GITTI_AYAR.TABLOLAR[y]; mevcut[t] = gittiTabloOku_(t); });
  var bugun = Utilities.formatDate(new Date(), "Europe/Istanbul", "yyyy-MM-dd");
  return GITTI.planla(GITTI.defterKayitlari(defter), mevcut, { tablolar: GITTI_AYAR.TABLOLAR, bugun: bugun, simdi: Date.now() });
}

// { [dokumanAdi]: { guncelleme, satirlar: { id: satir } } }
function gittiTabloOku_(tablo) {
  var out = {}, sayfa = "";
  do {
    var c = gittiIstek_("get", "https://firestore.googleapis.com/v1/" + gittiKok_() + "/tablolar/" + tablo + "/paketler?pageSize=100" + (sayfa ? "&pageToken=" + encodeURIComponent(sayfa) : ""));
    (c.documents || []).forEach(function (d) { out[d.name] = { guncelleme: d.updateTime, satirlar: GITTI.coz(d.fields && d.fields.rows) || {} }; });
    sayfa = c.nextPageToken;
  } while (sayfa);
  return out;
}

function gittiIstek_(yontem, adres, govde) {
  var y = UrlFetchApp.fetch(adres, {
    method: yontem, contentType: "application/json", muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken(), "X-Goog-User-Project": GITTI_AYAR.PROJE },
    payload: govde ? JSON.stringify(govde) : undefined
  });
  var kod = y.getResponseCode(), metin = y.getContentText();
  if (kod >= 200 && kod < 300) return metin ? JSON.parse(metin) : {};
  throw new Error("Firestore " + kod + ": " + metin.slice(0, 300));
}

function gittiGunluk_(p, deneme) {
  var o = p.ozet;
  Logger.log((deneme ? "DENEME (hiçbir şey yazılmadı): " : "Eşitlendi: ") + "defterde barkodsuz " + o.defter + " istif · değişen " + o.gorunur
    + " (gitti " + o.gitti + ", yarım " + o.yarim + ", firma " + o.firma + ") · zaten aynı " + o.ayni + " · elle düzeltilmiş " + o.elle
    + " · uygulamada daha ileride " + o.ormanOnde + " · uygulamada bulunamayan " + o.ormandaYok + " · sorunlu " + p.sorunlar.length);
  p.degisenler.forEach(function (d) { Logger.log("  " + d); });
  p.sorunlar.forEach(function (s) { Logger.log("  ATLANDI: " + s); });
}

// ---------------------------------------------------------------- saf mantık (ağ yok, test edilebilir)
var GITTI = (function () {
  var SIRA = { "": 0, "TAM": 0, "YARIM": 1, "GİTTİ": 2 };
  var HACIM_PAYI = 60; // dm³ (0,060 m³): adet tutup m³ bu kadar farklıysa yine aynı istif sayılır

  function buyuk(s) { return String(s == null ? "" : s).trim().toLocaleUpperCase("tr-TR"); }
  function stokOf(v) { var t = buyuk(v); return t === "GITTI" ? "GİTTİ" : t; }
  // "46,986" · "1.234,5" · "123" · 46.986 → sayı; boş → null
  function sayi(v) {
    if (v === null || v === undefined) return null;
    if (typeof v === "number") return v;
    var t = String(v).trim(); if (!t) return null;
    if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
  }
  // "2026-12-18 20:44:57" · "18.12.2026" → "2026-12-18"
  function tarih(v) {
    var t = String(v || "").trim(), m;
    if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[1] + "-" + m[2] + "-" + m[3];
    if ((m = t.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/))) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
    return "";
  }

  // sekmeler: [{ ad, degerler: 2 boyutlu dizi (ilk satır başlık) }]
  // Dönen: { kayitlar: { "yıl|no": kayıt }, sorunlar: [], toplam }
  function defterKayitlari(sekmeler) {
    var GEREKEN = ["yil", "numara", "barkod", "adet", "hacim", "kalanAdet", "kalanHacim", "durum"];
    var gruplar = {}, sorunlar = [];
    sekmeler.forEach(function (s) {
      var d = s.degerler || [], b = (d[0] || []).map(function (x) { return String(x).trim(); });
      var ix = {}; b.forEach(function (x, i) { if (!(x in ix)) ix[x] = i; });
      GEREKEN.forEach(function (k) { if (!(k in ix)) throw new Error('Ortak defterin "' + s.ad + '" sekmesinde "' + k + '" sütunu yok. Hiçbir şey yazılmadı.'); });
      for (var r = 1; r < d.length; r++) {
        var x = d[r], g = function (k) { return k in ix ? x[ix[k]] : ""; };
        if (!/^barkodsuz/i.test(String(g("barkod")).trim())) continue;
        var yil = String(sayi(g("yil")) || ""), no = sayi(g("numara"));
        if (!yil || !(no > 0)) continue;
        var k = yil + "|" + no;
        (gruplar[k] = gruplar[k] || []).push({
          yil: yil, no: no, sekme: s.ad, anahtar: g("anahtar"), durum: stokOf(g("durum")),
          adet: sayi(g("adet")), hacim: sayi(g("hacim")) == null ? null : Math.round(sayi(g("hacim")) * 1000),
          kalanAdet: sayi(g("kalanAdet")), kalanHacim: sayi(g("kalanHacim")) == null ? null : Math.round(sayi(g("kalanHacim")) * 1000),
          tarih: tarih(g("arsivTarihi")) || tarih(g("sonGuncelleme")),
          firma: String(g("alanSirket") || "").replace(/\s+/g, " ").trim()
        });
      }
    });
    var kayitlar = {}, toplam = 0;
    Object.keys(gruplar).forEach(function (k) {
      var l = gruplar[k], ilk = l[0];
      var ayni = l.every(function (y) { return y.durum === ilk.durum && y.adet === ilk.adet && y.kalanAdet === ilk.kalanAdet && y.kalanHacim === ilk.kalanHacim; });
      if (!ayni) { sorunlar.push(ilk.yil + " yılı " + ilk.no + " no: defterde birbirini tutmayan " + l.length + " kayıt var"); return; }
      kayitlar[k] = ilk; toplam++;
    });
    return { kayitlar: kayitlar, sorunlar: sorunlar, toplam: toplam };
  }

  function esitSayi(a, b) { return (a == null && b == null) || (a != null && b != null && Number(a) === Number(b)); }

  // defter: defterKayitlari() sonucu. mevcut: { tablo: { dokumanAdi: { guncelleme, satirlar } } }
  // Dönen: { yazilacak: [{ dokuman, guncelleme, satirlar: { id: { alan: değer } } }], degisenler: [metin], sorunlar: [metin], ozet }
  function planla(defter, mevcut, o) {
    var YAZAN = "Otomatik (ortak istif defteri)";
    var ozet = { defter: defter.toplam, gorunur: 0, gitti: 0, yarim: 0, firma: 0, ayni: 0, elle: 0, ormanOnde: 0, ormandaYok: 0, kayit: 0 };
    var sorunlar = defter.sorunlar.slice(), degisenler = [], dokumanlar = {};
    // uygulamadaki satırlar: tablo → istifNo → [{ dokuman, id, r }]
    var dizin = {};
    Object.keys(mevcut).forEach(function (t) {
      dizin[t] = {};
      Object.keys(mevcut[t]).forEach(function (dn) {
        var sat = mevcut[t][dn].satirlar;
        Object.keys(sat).forEach(function (id) { var r = sat[id]; if (r && r.istifNo != null) (dizin[t][String(r.istifNo)] = dizin[t][String(r.istifNo)] || []).push({ dokuman: dn, id: id, r: r }); });
      });
    });
    Object.keys(defter.kayitlar).forEach(function (k) {
      var d = defter.kayitlar[k], tablo = o.tablolar[d.yil], ad = d.yil + " yılı " + d.no + " no";
      if (!tablo) return;
      var l = (dizin[tablo] || {})[String(d.no)] || [];
      var islem = d.durum === "GİTTİ" || d.durum === "YARIM";
      if (!l.length) { if (islem) ozet.ormandaYok++; return; }
      if (l.length > 1) { if (islem) sorunlar.push(ad + ": uygulamada bu numarada " + l.length + " satır var"); return; }
      var s = l[0], r = s.r, es = r._es || null;
      var tutar = r.adet === d.adet && r.hacim != null && d.hacim != null && Math.abs(r.hacim - d.hacim) <= HACIM_PAYI;
      var yaz = {}, notlar = [];
      // 1) Stok durumu ve kalan
      (function () {
        if (!islem) {
          if (es && es.stok && SIRA[es.stok] > 0) sorunlar.push(ad + ": defterde yeniden \"" + d.durum.toLocaleLowerCase("tr-TR") + "\" görünüyor; uygulamadaki " + es.stok + " işaretine dokunulmadı");
          return;
        }
        if (r.adet !== d.adet || r.hacim == null || d.hacim == null || Math.abs(r.hacim - d.hacim) > HACIM_PAYI) {
          sorunlar.push(ad + ": adet ya da m³ tutmuyor (uygulama " + r.adet + " ad. " + (r.hacim / 1000) + " m³, defter " + d.adet + " ad. " + (d.hacim / 1000) + " m³)"); return;
        }
        var hedef;
        if (d.durum === "GİTTİ") hedef = { stok: "GİTTİ", kalanAdet: 0, kalanHacim: 0 };
        else {
          if (!(d.kalanAdet > 0 && d.kalanAdet < r.adet && d.kalanHacim > 0 && d.kalanHacim < r.hacim + HACIM_PAYI)) {
            sorunlar.push(ad + ": defterdeki kalan okunamadı ya da tutarsız (" + d.kalanAdet + " ad. " + (d.kalanHacim == null ? "?" : d.kalanHacim / 1000) + " m³)"); return;
          }
          hedef = { stok: "YARIM", kalanAdet: d.kalanAdet, kalanHacim: d.kalanHacim };
        }
        var imza = hedef.stok + "|" + hedef.kalanAdet + "|" + hedef.kalanHacim;
        var simdi = { stok: stokOf(r.stok), kalanAdet: r.kalanAdet == null ? r.adet : r.kalanAdet, kalanHacim: r.kalanHacim == null ? r.hacim : r.kalanHacim };
        if (es && es.imza === imza) {
          // Defter, betiğin son yazdığından beri değişmedi. Uygulamada fark varsa elle düzeltilmiştir: dokunulmaz.
          var elle = simdi.stok !== es.stok || !esitSayi(simdi.kalanAdet, es.kalanAdet) || !esitSayi(simdi.kalanHacim, es.kalanHacim) || (es.gittiTarih && r.gittiTarih !== es.gittiTarih);
          if (elle) ozet.elle++; else ozet.ayni++;
          return;
        }
        // Yalnız ileri: uygulama defterden ilerideyse (elle işlenmiş) dokunulmaz.
        if (SIRA[simdi.stok] > SIRA[hedef.stok] || (simdi.stok === hedef.stok && hedef.stok === "YARIM" && simdi.kalanAdet < hedef.kalanAdet)) { ozet.ormanOnde++; return; }
        if (simdi.stok !== hedef.stok) yaz.stok = hedef.stok;
        if (!esitSayi(r.kalanAdet, hedef.kalanAdet)) yaz.kalanAdet = hedef.kalanAdet;
        if (!esitSayi(r.kalanHacim, hedef.kalanHacim)) yaz.kalanHacim = hedef.kalanHacim;
        var gt = r.gittiTarih || "";
        var gorunur = Object.keys(yaz).length > 0;
        yaz._es = { imza: imza, stok: hedef.stok, kalanAdet: hedef.kalanAdet, kalanHacim: hedef.kalanHacim, gittiTarih: gt || null, z: o.simdi };
        if (gorunur) {
          if (hedef.stok === "GİTTİ") ozet.gitti++; else ozet.yarim++;
          notlar.push((simdi.stok || "boş") + " → " + hedef.stok + (hedef.stok === "YARIM" ? ", kalan " + hedef.kalanAdet + " ad. " + (hedef.kalanHacim / 1000).toLocaleString("tr-TR") + " m³" : "") + (yaz.gittiTarih ? ", gitti tarihi " + yaz.gittiTarih : ""));
        } else { ozet.ayni++; ozet.kayit++; }
      })();
      // 2) Firma: yalnız uygulamada boşsa ve betik bu istife daha önce firma yazmadıysa
      if (d.firma && !buyuk(r.firma) && !r._ef) {
        if (tutar) { yaz.firma = d.firma; yaz._ef = d.firma; ozet.firma++; notlar.push("firma " + d.firma); }
        else if (!islem) sorunlar.push(ad + ": firma yazılmadı, adet ya da m³ tutmuyor");
      }
      var gorunur = Object.keys(yaz).some(function (a) { return a.charAt(0) !== "_"; });
      if (!Object.keys(yaz).length) return;
      if (gorunur) {
        yaz._g = YAZAN; yaz._z = o.simdi; ozet.gorunur++;
        degisenler.push(ad + " (" + tablo + "): " + notlar.join(", "));
      }
      var dk = dokumanlar[s.dokuman] || (dokumanlar[s.dokuman] = { dokuman: s.dokuman, guncelleme: mevcut[tablo][s.dokuman].guncelleme, satirlar: {} });
      dk.satirlar[s.id] = yaz;
    });
    return { yazilacak: Object.keys(dokumanlar).map(function (k) { return dokumanlar[k]; }), degisenler: degisenler, sorunlar: sorunlar, ozet: ozet };
  }

  // ---- Firestore REST biçimi
  function kodla(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === "string") return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(kodla) } };
    var f = {}; Object.keys(v).forEach(function (k) { if (v[k] !== undefined) f[k] = kodla(v[k]); });
    return { mapValue: { fields: f } };
  }
  function coz(d) {
    if (!d) return undefined;
    if ("stringValue" in d) return d.stringValue;
    if ("integerValue" in d) return Number(d.integerValue);
    if ("doubleValue" in d) return Number(d.doubleValue);
    if ("booleanValue" in d) return d.booleanValue;
    if ("nullValue" in d) return null;
    if ("timestampValue" in d) return d.timestampValue;
    if ("arrayValue" in d) return (d.arrayValue.values || []).map(coz);
    if ("mapValue" in d) { var o = {}, f = d.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = coz(f[k]); }); return o; }
    return undefined;
  }
  function yol(s) { return /^[A-Za-z_][A-Za-z_0-9]*$/.test(s) ? s : "`" + String(s).replace(/[`\\]/g, function (c) { return "\\" + c; }) + "`"; }

  // Yalnız yazılan alanlar güncellenir (updateMask). Paket o arada değiştiyse (currentDocument) yazma reddedilir.
  function yazmalar(yazilacak) {
    return yazilacak.map(function (d) {
      var yollar = [];
      Object.keys(d.satirlar).forEach(function (id) { Object.keys(d.satirlar[id]).forEach(function (a) { yollar.push("rows." + yol(id) + "." + yol(a)); }); });
      var w = { update: { name: d.dokuman, fields: { rows: kodla(d.satirlar) } }, updateMask: { fieldPaths: yollar } };
      if (d.guncelleme) w.currentDocument = { updateTime: d.guncelleme };
      return w;
    }).filter(function (w) { return w.updateMask.fieldPaths.length; });
  }

  return { defterKayitlari: defterKayitlari, planla: planla, yazmalar: yazmalar, kodla: kodla, coz: coz, sayi: sayi, tarih: tarih };
})();
