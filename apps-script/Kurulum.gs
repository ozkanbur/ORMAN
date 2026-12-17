// ============================================================================
// ORMAN · ETB sevkiyatları otomatik eşitleme (Google Apps Script)
//
// Kadir'in "STOK TAKİP Kayıtlar" Google tablosunu belli aralıklarla okur ve
// Depo takip uygulamasındaki "ETB sevkiyatları" sayfasının verisini günceller.
// TC kimlik numaraları uygulamaya yazılmaz. Kurulum: apps-script/KURULUM.md
// ============================================================================

var AYAR = {
  TABLO_ID: "",              // Kadir'in tablosunun adresindeki uzun kimlik (…/spreadsheets/d/BU_KISIM/edit)
  SAYFA: "Sevkiyat",         // tablodaki sayfanın adı
  PROJE: "orman-erp",        // Firebase proje kimliği (js/config/firebase-config.js)
  DAKIKA: 15                 // kaç dakikada bir bakılsın (1, 5, 10, 15 ya da 30)
};

// Bir kez elle çalıştırın: izin ister, ilk eşitlemeyi yapar ve zamanlayıcıyı kurar.
function kur() {
  durdur();
  esitle(true);
  ScriptApp.newTrigger("esitle").timeBased().everyMinutes(AYAR.DAKIKA).create();
  Logger.log("Kuruldu: her " + AYAR.DAKIKA + " dakikada bir tablo kontrol edilecek.");
}

// Zamanlayıcıyı kaldırır. Veriye dokunmaz.
function durdur() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "esitle") ScriptApp.deleteTrigger(t); });
}

// Tabloda değişiklik yoksa hiçbir şey yapmaz. zorla = true ise yine de karşılaştırır.
function esitle(zorla) {
  if (!AYAR.TABLO_ID) throw new Error("AYAR.TABLO_ID boş. Kadir'in tablosunun kimliğini yazın.");
  var kilit = LockService.getScriptLock();
  if (!kilit.tryLock(20000)) return;
  try {
    var ss = SpreadsheetApp.openById(AYAR.TABLO_ID);
    var sh = ss.getSheetByName(AYAR.SAYFA) || ss.getSheets()[0];
    var degerler = sh.getDataRange().getDisplayValues();
    var ozetAnahtar = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(degerler), Utilities.Charset.UTF_8));
    var ozellik = PropertiesService.getScriptProperties();
    if (zorla !== true && ozellik.getProperty("sonOzet") === ozetAnahtar) return;

    var kok = "projects/" + AYAR.PROJE + "/databases/(default)/documents";
    var mevcut = {};
    ESITLE.YILLAR.forEach(function (y) { mevcut[ESITLE.fizikselAd(y)] = tabloyuOku_(kok, ESITLE.fizikselAd(y)); });
    var plan = ESITLE.planla(degerler, mevcut, { simdi: Date.now() });
    var yaz = ESITLE.yazmalar(plan.degisiklikler, kok);
    for (var i = 0; i < yaz.length; i += 400) istek_("post", "https://firestore.googleapis.com/v1/" + kok + ":commit", { writes: yaz.slice(i, i + 400) });
    ozellik.setProperty("sonOzet", ozetAnahtar);
    var o = plan.ozet;
    Logger.log("Eşitlendi: tabloda " + o.tablodaki + " satır · yeni " + o.yeni + " · güncellenen " + o.guncellenen + " · silinen " + o.silinen
      + " · aynı " + o.ayni + (o.atlanan ? " · okunamayan " + o.atlanan : "") + (o.yilDisi ? " · yıl listesinde olmayan " + o.yilDisi : ""));
    if (o.silmeAtlandi) Logger.log("UYARI: Tabloda " + o.silmeAtlandi + " satır eksik görünüyor. Bu kadar çok satır tek seferde silinmedi; tabloyu kontrol edin.");
  } finally { kilit.releaseLock(); }
}

function tabloyuOku_(kok, tablo) {
  var satir = {}, sayfa = "";
  do {
    var c = istek_("get", "https://firestore.googleapis.com/v1/" + kok + "/tablolar/" + tablo + "/paketler?pageSize=100" + (sayfa ? "&pageToken=" + encodeURIComponent(sayfa) : ""));
    (c.documents || []).forEach(function (d) { var r = ESITLE.paketSatirlari(d); for (var id in r) satir[id] = r[id]; });
    sayfa = c.nextPageToken;
  } while (sayfa);
  return satir;
}

function istek_(yontem, adres, govde) {
  var y = UrlFetchApp.fetch(adres, {
    method: yontem, contentType: "application/json", muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken(), "X-Goog-User-Project": AYAR.PROJE },
    payload: govde ? JSON.stringify(govde) : undefined
  });
  var kod = y.getResponseCode(), metin = y.getContentText();
  if (kod >= 200 && kod < 300) return metin ? JSON.parse(metin) : {};
  var ipucu = kod === 403 ? " Bu Google hesabının Firebase projesinde (" + AYAR.PROJE + ") yetkisi yok ya da Cloud Firestore API bu betiğin projesinde kapalı. KURULUM.md'deki 'Hata alırsanız' bölümüne bakın." : "";
  throw new Error("Firestore " + kod + ": " + metin.slice(0, 300) + ipucu);
}
