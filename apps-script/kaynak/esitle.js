// Google Apps Script için saf eşitleme mantığı. Ekran yok, ağ yok: test edilebilir.
// Kadir'in "STOK TAKİP Kayıtlar" tablosundaki satırları, uygulamanın Firestore'daki `sevkiyat` tablosuyla karşılaştırır
// ve yapılması gereken değişiklikleri (yeni, güncellenen, silinen satırlar) çıkarır.
import { tablodanOku, ALANLAR, yilOf } from "../../site/js/hesaplar/sevkiyat.js";
import { paketOf } from "../../site/js/core/chunk.js";

export const TABLO = "sevkiyat", PAKET = 8, YILLAR = [2026, 2027], TEMEL_YIL = 2026;
export const KAYNAK = "tablo-oto", YAZAN = "Otomatik (STOK TAKİP tablosu)";
export const fizikselAd = (y) => (y === TEMEL_YIL ? TABLO : `${TABLO}_${y}`);

const esit = (a, b) => (typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-9 : String(a ?? "") === String(b ?? ""));

// tabloSatirlari: tablonun görünen değerleri (2 boyutlu dizi). mevcut: { [fizikselTablo]: { [satirId]: satir } }.
// Dönen: { degisiklikler: [{ tablo, paket, yaz: {id: {alan: değer}}, alanSil: {id: [alan]}, satirSil: [id] }], ozet }
export function planla(tabloSatirlari, mevcut, { simdi = Date.now(), silmeSiniri = 0.25 } = {}) {
  const { kayitlar, atlanan } = tablodanOku(tabloSatirlari);
  const ozet = { tablodaki: kayitlar.length, yeni: 0, guncellenen: 0, ayni: 0, silinen: 0, atlanan, yilDisi: 0, silmeAtlandi: 0 };
  if (!kayitlar.length) throw new Error("Tabloda hiç ETB satırı okunamadı. Hiçbir şey değiştirilmedi.");
  // Tablonun sahip olduğu alanlar: tabloda boşaltılan hücre uygulamada da silinsin diye.
  const tabloAlanlari = new Set(kayitlar.flatMap((k) => Object.keys(k)).filter((a) => ALANLAR.includes(a)));
  const yillar = new Map();
  for (const k of kayitlar) {
    const y = yilOf(k);
    if (!YILLAR.includes(y)) { ozet.yilDisi++; continue; }
    if (!yillar.has(y)) yillar.set(y, []);
    yillar.get(y).push(k);
  }
  const paketler = new Map();
  const pk = (tablo, id) => { const p = paketOf(id, PAKET), a = tablo + "/" + p;
    if (!paketler.has(a)) paketler.set(a, { tablo, paket: p, yaz: {}, alanSil: {}, satirSil: [] }); return paketler.get(a); };
  const iz = { _g: YAZAN, _z: simdi, kaynak: KAYNAK };
  for (const [y, liste] of yillar) {
    const tablo = fizikselAd(y), eski = mevcut[tablo] ?? {}, gelen = new Set();
    for (const k of liste) {
      gelen.add(k.id);
      const alanlar = Object.fromEntries(ALANLAR.filter((a) => k[a] !== undefined).map((a) => [a, k[a]]));
      const e = eski[k.id];
      if (!e) { pk(tablo, k.id).yaz[k.id] = { id: k.id, ...alanlar, ...iz }; ozet.yeni++; continue; }
      const degisen = Object.fromEntries(Object.entries(alanlar).filter(([a, v]) => !esit(e[a], v)));
      const silinen = [...tabloAlanlari].filter((a) => alanlar[a] === undefined && e[a] !== undefined && e[a] !== null);
      if (!Object.keys(degisen).length && !silinen.length) { ozet.ayni++; continue; }
      const p = pk(tablo, k.id);
      p.yaz[k.id] = { ...degisen, ...iz };
      if (silinen.length) p.alanSil[k.id] = silinen;
      ozet.guncellenen++;
    }
    // Tablodan kaldırılan satırlar uygulamadan da silinir. Bir seferde çok satır gidecekse (yanlış dosya, boşaltılmış sayfa) silme yapılmaz.
    const fazla = Object.keys(eski).filter((id) => !gelen.has(id));
    if (fazla.length > Math.max(10, Object.keys(eski).length * silmeSiniri)) { ozet.silmeAtlandi += fazla.length; continue; }
    for (const id of fazla) { pk(tablo, id).satirSil.push(id); ozet.silinen++; }
  }
  return { degisiklikler: [...paketler.values()], ozet };
}

// ---- Firestore REST biçimi ----
export function kodla(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(kodla) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, kodla(x)])) } };
}
export function coz(d) {
  if (!d) return undefined;
  if ("stringValue" in d) return d.stringValue;
  if ("integerValue" in d) return Number(d.integerValue);
  if ("doubleValue" in d) return Number(d.doubleValue);
  if ("booleanValue" in d) return d.booleanValue;
  if ("nullValue" in d) return null;
  if ("timestampValue" in d) return d.timestampValue;
  if ("arrayValue" in d) return (d.arrayValue.values ?? []).map(coz);
  if ("mapValue" in d) return Object.fromEntries(Object.entries(d.mapValue.fields ?? {}).map(([k, x]) => [k, coz(x)]));
  return undefined;
}
const yolParcasi = (s) => (/^[A-Za-z_][A-Za-z_0-9]*$/.test(s) ? s : "`" + String(s).replace(/[`\\]/g, (c) => "\\" + c) + "`");

// Bir paket dokümanının listesi → { [satirId]: satir }
export const paketSatirlari = (dokuman) => coz(dokuman.fields?.rows) ?? {};

// Değişiklikleri Firestore "commit" yazmalarına çevirir. Yalnız değişen alanlar yazılır, gerisine dokunulmaz.
export function yazmalar(degisiklikler, kok) {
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
