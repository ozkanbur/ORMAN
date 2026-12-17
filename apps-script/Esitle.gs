// ORMAN · ETB sevkiyatları eşitleme mantığı. Bu dosya otomatik üretilir; elle değiştirmeyin.
// Kaynak: js/hesaplar/sevkiyat.js ve js/core/chunk.js (site.zip içinde). Yeniden üretme: apps-script/KURULUM.md (en alttaki bölüm)
var ESITLE = (() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // apps-script/kaynak/esitle.js
  var esitle_exports = {};
  __export(esitle_exports, {
    KAYNAK: () => KAYNAK,
    PAKET: () => PAKET,
    TABLO: () => TABLO,
    TEMEL_YIL: () => TEMEL_YIL,
    YAZAN: () => YAZAN,
    YILLAR: () => YILLAR,
    coz: () => coz,
    fizikselAd: () => fizikselAd,
    kodla: () => kodla,
    paketSatirlari: () => paketSatirlari,
    planla: () => planla,
    yazmalar: () => yazmalar
  });

  // site/js/hesaplar/sevkiyat.js
  var ALANLAR = [
    "tarih",
    "saat",
    "etbNo",
    "partiNo",
    "istifNo",
    "cins",
    "nevi",
    "sinif",
    "adet",
    "miktar",
    "birimFiyat",
    "alici",
    "vekil",
    "varis",
    "plaka",
    "dorse",
    "sofor",
    "aracCinsi",
    "takipYol",
    "yer",
    "satisNo",
    "satisTarihi",
    "kalanAdet",
    "kalanM3"
  ];
  var bosMu = (v) => v == null || typeof v === "string" && v.trim() === "";
  var metin = (v) => bosMu(v) ? void 0 : String(v).replace(/\s+/g, " ").trim();
  function sayiOku(v, ondalik = false) {
    if (typeof v === "number") return Number.isFinite(v) ? v : void 0;
    if (bosMu(v)) return void 0;
    let s = String(v).replace(/\s/g, "").replace(/[^\d.,-]/g, "");
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (!ondalik && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const n = Number(s);
    return s !== "" && Number.isFinite(n) ? n : void 0;
  }
  var no = (v) => {
    const s = metin(v);
    return s && /^\d+$/.test(s) ? Number(s) : s;
  };
  var tcTemizle = (v) => metin(String(v != null ? v : "").replace(/\(\s*\d{11}\s*\)/g, " ").replace(/\b\d{11}\b/g, " "));
  function kalanOku(v) {
    const m = /(-?[\d.]+)\s*Adet\s*(-?[\d.,]+)\s*M/i.exec(String(v != null ? v : ""));
    return m ? { adet: sayiOku(m[1]), m3: sayiOku(m[2], true) } : {};
  }
  var kayitId = (etbNo, partiNo, istifNo) => {
    var _a;
    return "e" + String(etbNo).replace(/[^\w]/g, "") + "-" + String((_a = partiNo != null ? partiNo : istifNo) != null ? _a : "").replace(/[^\w]/g, "");
  };
  var isoTarih = (v) => {
    if (typeof v === "number" && v > 2e4 && v < 8e4) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5);
      return d.toISOString().slice(0, 10);
    }
    const s = metin(v);
    if (!s) return void 0;
    if (/^\d{4}-\d\d-\d\d/.test(s)) return s.slice(0, 10);
    const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/.exec(s);
    return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : void 0;
  };
  var saatOku = (v) => {
    if (typeof v === "number" && v >= 0 && v < 1) {
      const dk = Math.round(v * 1440);
      return `${String(Math.floor(dk / 60)).padStart(2, "0")}:${String(dk % 60).padStart(2, "0")}`;
    }
    const m = /(\d{1,2}):(\d{2})/.exec(String(v != null ? v : ""));
    return m ? `${m[1].padStart(2, "0")}:${m[2]}` : void 0;
  };
  var sade = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== void 0 && v !== ""));
  function tamamla(r, kaynak) {
    if (bosMu(r.etbNo) || !r.tarih) return null;
    const k = kalanOku(r.kalan);
    return sade({
      id: kayitId(r.etbNo, r.partiNo, r.istifNo),
      tarih: r.tarih,
      saat: r.saat,
      etbNo: metin(r.etbNo),
      partiNo: no(r.partiNo),
      istifNo: no(r.istifNo),
      cins: metin(r.cins),
      nevi: metin(r.nevi),
      sinif: r.sinif === "-" ? void 0 : metin(r.sinif),
      adet: sayiOku(r.adet),
      miktar: sayiOku(r.miktar, true),
      birimFiyat: sayiOku(r.birimFiyat),
      alici: tcTemizle(r.alici),
      vekil: tcTemizle(r.vekil),
      varis: metin(r.varis),
      plaka: metin(r.plaka),
      dorse: metin(r.dorse),
      sofor: tcTemizle(r.sofor),
      aracCinsi: metin(r.aracCinsi),
      takipYol: metin(r.takipYol),
      yer: metin(r.yer),
      satisNo: metin(r.satisNo),
      satisTarihi: metin(r.satisTarihi),
      kalanAdet: k.adet,
      kalanM3: k.m3,
      kaynak
    });
  }
  var SUTUNLAR = [
    // [alan, başlığın sadeleştirilmiş hâli ile başlayan sözcükler]
    ["gun", ["gun"]],
    ["ay", ["ay"]],
    ["yil", ["yil"]],
    ["tarih", ["tarih", "sevktarihi"]],
    ["saat", ["saat"]],
    ["etbNo", ["etbno", "etb", "belgeno"]],
    ["partiNo", ["partino", "parti"]],
    ["istifNo", ["istifno", "istif"]],
    ["cins", ["cins", "agacturu"]],
    ["nevi", ["nevi", "urun"]],
    ["sinif", ["sinif"]],
    ["adet", ["adet"]],
    ["miktar", ["miktar", "m3", "hacim"]],
    ["birimFiyat", ["birimfiyat", "fiyat"]],
    ["alici", ["alici"]],
    ["vekil", ["vekil"]],
    ["varis", ["varis", "varisyeri"]],
    ["plaka", ["plaka", "aracplaka"]],
    ["dorse", ["dorse", "dorseplaka"]],
    ["sofor", ["sofor"]],
    ["kalan", ["kalan"]]
  ];
  var sadelestir = (s) => String(s != null ? s : "").toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/³/g, "3").replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");
  function tablodanOku(satirlar) {
    const bi = satirlar.findIndex((s) => s.some((x) => sadelestir(x).startsWith("etb")));
    if (bi < 0) throw new Error("Dosyada “ETB No” sütunu bulunamadı. STOK TAKİP Kayıtlar tablosunun Excel ya da CSV hâlini seçin.");
    const baslik = satirlar[bi].map(sadelestir), yer = {};
    for (const [alan, adlar] of SUTUNLAR) {
      const i = baslik.findIndex((b, j2) => !Object.values(yer).includes(j2) && adlar.some((a) => b === a));
      const j = i >= 0 ? i : baslik.findIndex((b, k) => !Object.values(yer).includes(k) && adlar.some((a) => a.length > 2 && b.startsWith(a)));
      if (j >= 0) yer[alan] = j;
    }
    const eksik = [["etbNo", "ETB No"], ["miktar", "Miktar"]].filter(([a]) => yer[a] == null).map(([, b]) => b);
    if (yer.tarih == null && (yer.gun == null || yer.ay == null || yer.yil == null)) eksik.push("Tarih (ya da Gün / Ay / Yıl)");
    if (eksik.length) throw new Error("Dosyada şu sütunlar bulunamadı: " + eksik.join(", "));
    const kayitlar = [], gorulen = /* @__PURE__ */ new Set();
    let atlanan = 0;
    for (const s of satirlar.slice(bi + 1)) {
      const d = (a2) => yer[a2] == null ? void 0 : s[yer[a2]];
      if (bosMu(d("etbNo")) || s.some((x) => sadelestir(x).includes("toplam"))) continue;
      const g = sayiOku(d("gun")), a = sayiOku(d("ay")), y = sayiOku(d("yil"));
      const tarih = yer.tarih != null ? isoTarih(d("tarih")) : g && a && y ? `${y}-${String(a).padStart(2, "0")}-${String(g).padStart(2, "0")}` : void 0;
      const r = {};
      for (const [alan] of SUTUNLAR) r[alan] = d(alan);
      const k = tamamla(__spreadProps(__spreadValues({}, r), { tarih, saat: saatOku(d("saat")) }), "tablo");
      if (!k || gorulen.has(k.id)) {
        atlanan++;
        continue;
      }
      gorulen.add(k.id);
      kayitlar.push(k);
    }
    return { kayitlar, silinecek: [], atlanan };
  }
  var yilOf = (r) => {
    var _a;
    return Number(String((_a = r.tarih) != null ? _a : "").slice(0, 4));
  };

  // site/js/core/chunk.js
  function hash32(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function paketOf(id, paketSayisi) {
    return "p" + String(hash32(String(id)) % paketSayisi).padStart(3, "0");
  }

  // apps-script/kaynak/esitle.js
  var TABLO = "sevkiyat";
  var PAKET = 8;
  var YILLAR = [2026, 2027];
  var TEMEL_YIL = 2026;
  var KAYNAK = "tablo-oto";
  var YAZAN = "Otomatik (STOK TAKİP tablosu)";
  var fizikselAd = (y) => y === TEMEL_YIL ? TABLO : `${TABLO}_${y}`;
  var esit = (a, b) => typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-9 : String(a != null ? a : "") === String(b != null ? b : "");
  function planla(tabloSatirlari, mevcut, { simdi = Date.now(), silmeSiniri = 0.25 } = {}) {
    var _a;
    const { kayitlar, atlanan } = tablodanOku(tabloSatirlari);
    const ozet = { tablodaki: kayitlar.length, yeni: 0, guncellenen: 0, ayni: 0, silinen: 0, atlanan, yilDisi: 0, silmeAtlandi: 0 };
    if (!kayitlar.length) throw new Error("Tabloda hiç ETB satırı okunamadı. Hiçbir şey değiştirilmedi.");
    const tabloAlanlari = new Set(kayitlar.flatMap((k) => Object.keys(k)).filter((a) => ALANLAR.includes(a)));
    const yillar = /* @__PURE__ */ new Map();
    for (const k of kayitlar) {
      const y = yilOf(k);
      if (!YILLAR.includes(y)) {
        ozet.yilDisi++;
        continue;
      }
      if (!yillar.has(y)) yillar.set(y, []);
      yillar.get(y).push(k);
    }
    const paketler = /* @__PURE__ */ new Map();
    const pk = (tablo, id) => {
      const p = paketOf(id, PAKET), a = tablo + "/" + p;
      if (!paketler.has(a)) paketler.set(a, { tablo, paket: p, yaz: {}, alanSil: {}, satirSil: [] });
      return paketler.get(a);
    };
    const iz = { _g: YAZAN, _z: simdi, kaynak: KAYNAK };
    for (const [y, liste] of yillar) {
      const tablo = fizikselAd(y), eski = (_a = mevcut[tablo]) != null ? _a : {}, gelen = /* @__PURE__ */ new Set();
      for (const k of liste) {
        gelen.add(k.id);
        const alanlar = Object.fromEntries(ALANLAR.filter((a) => k[a] !== void 0).map((a) => [a, k[a]]));
        const e = eski[k.id];
        if (!e) {
          pk(tablo, k.id).yaz[k.id] = __spreadValues(__spreadValues({ id: k.id }, alanlar), iz);
          ozet.yeni++;
          continue;
        }
        const degisen = Object.fromEntries(Object.entries(alanlar).filter(([a, v]) => !esit(e[a], v)));
        const silinen = [...tabloAlanlari].filter((a) => alanlar[a] === void 0 && e[a] !== void 0 && e[a] !== null);
        if (!Object.keys(degisen).length && !silinen.length) {
          ozet.ayni++;
          continue;
        }
        const p = pk(tablo, k.id);
        p.yaz[k.id] = __spreadValues(__spreadValues({}, degisen), iz);
        if (silinen.length) p.alanSil[k.id] = silinen;
        ozet.guncellenen++;
      }
      const fazla = Object.keys(eski).filter((id) => !gelen.has(id));
      if (fazla.length > Math.max(10, Object.keys(eski).length * silmeSiniri)) {
        ozet.silmeAtlandi += fazla.length;
        continue;
      }
      for (const id of fazla) {
        pk(tablo, id).satirSil.push(id);
        ozet.silinen++;
      }
    }
    return { degisiklikler: [...paketler.values()], ozet };
  }
  function kodla(v) {
    if (v === null || v === void 0) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === "string") return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(kodla) } };
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).filter(([, x]) => x !== void 0).map(([k, x]) => [k, kodla(x)])) } };
  }
  function coz(d) {
    var _a, _b;
    if (!d) return void 0;
    if ("stringValue" in d) return d.stringValue;
    if ("integerValue" in d) return Number(d.integerValue);
    if ("doubleValue" in d) return Number(d.doubleValue);
    if ("booleanValue" in d) return d.booleanValue;
    if ("nullValue" in d) return null;
    if ("timestampValue" in d) return d.timestampValue;
    if ("arrayValue" in d) return ((_a = d.arrayValue.values) != null ? _a : []).map(coz);
    if ("mapValue" in d) return Object.fromEntries(Object.entries((_b = d.mapValue.fields) != null ? _b : {}).map(([k, x]) => [k, coz(x)]));
    return void 0;
  }
  var yolParcasi = (s) => /^[A-Za-z_][A-Za-z_0-9]*$/.test(s) ? s : "`" + String(s).replace(/[`\\]/g, (c) => "\\" + c) + "`";
  var paketSatirlari = (dokuman) => {
    var _a, _b;
    return (_b = coz((_a = dokuman.fields) == null ? void 0 : _a.rows)) != null ? _b : {};
  };
  function yazmalar(degisiklikler, kok) {
    return degisiklikler.map((d) => {
      const yollar = [], rows = {};
      for (const [id, alanlar] of Object.entries(d.yaz)) {
        rows[id] = alanlar;
        for (const a of Object.keys(alanlar)) yollar.push(`rows.${yolParcasi(id)}.${yolParcasi(a)}`);
      }
      for (const [id, alanlar] of Object.entries(d.alanSil)) for (const a of alanlar) yollar.push(`rows.${yolParcasi(id)}.${yolParcasi(a)}`);
      for (const id of d.satirSil) yollar.push(`rows.${yolParcasi(id)}`);
      return { update: { name: `${kok}/tablolar/${d.tablo}/paketler/${d.paket}`, fields: { rows: kodla(rows) } }, updateMask: { fieldPaths: yollar } };
    }).filter((w) => w.updateMask.fieldPaths.length);
  }
  return __toCommonJS(esitle_exports);
})();
