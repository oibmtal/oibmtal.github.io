/* Kitap PDF'ini uygulamanın üstünde gösterir. Uygulama Google'ın kısıtlı çerçevesinde çalışır ve Chrome orada PDF açmaz;
   bu yüzden uygulama buraya mesaj gönderir, PDF bu sayfada açılır. */
(function () {
  var IZINLI_UYGULAMA = /^https:\/\/([a-z0-9-]+\.)*googleusercontent\.com$/;
  var IZINLI_ADRES = /^https:\/\/(([a-z0-9-]+\.)*(meb\.gov\.tr|eba\.gov\.tr)\/|drive\.google\.com\/file\/d\/[\w-]+\/preview)/i;
  var kutu = null, sahip = null, sahipAdres = '';
  function kapat(haberVer) {
    if (!kutu) return;
    kutu.remove(); kutu = null;
    if (haberVer && sahip) sahip.postMessage({ tur: 'kitap-pdf', islem: 'kapandi' }, sahipAdres);
  }
  function oge(ad, stil, metin) { var e = document.createElement(ad); e.style.cssText = stil; if (metin) e.textContent = metin; return e; }
  function ac(adres, baslik) {
    kapat(false);
    kutu = oge('div', 'position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;background:#12262b;font:600 15px system-ui,sans-serif;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)');
    kutu.id = 'kitapKatman'; kutu.setAttribute('role', 'dialog'); kutu.setAttribute('aria-label', baslik);
    var ust = oge('div', 'display:flex;gap:12px;align-items:center;padding:8px 14px;background:#0b6468;color:#fff');
    var dugme = 'font:inherit;border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.14);color:#fff;border-radius:8px;padding:7px 14px;cursor:pointer;text-decoration:none;white-space:nowrap';
    var geri = oge('button', dugme, '← Kitaplık'); geri.id = 'kitapKapat'; geri.onclick = function () { kapat(true); };
    var ad = oge('div', 'flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', baslik);
    var ipucu = oge('div', 'font-weight:500;font-size:13.5px;white-space:nowrap', 'İndirmek için PDF çubuğundaki ⬇ düğmesine bas');
    ust.append(geri, ad, ipucu);
    var alan = oge('div', 'position:relative;flex:1 1 auto;min-height:0;background:#525659');
    alan.append(oge('div', 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:500', 'Kitap yükleniyor… Büyük kitaplarda biraz sürebilir.'));
    var f = oge('iframe', 'position:absolute;inset:0;width:100%;height:100%;border:0'); f.title = baslik; f.src = adres; f.setAttribute('allowfullscreen', '');
    alan.append(f); kutu.append(ust, alan); document.body.append(kutu); geri.focus();
  }
  // EBA sunucusu dosyanın buradan indirilmesine izin verir; ilerleme uygulamaya bildirilir
  async function indir(kime, kaynak, m) {
    var de = function (x) { x.tur = 'kitap-pdf'; x.no = m.no; kime.postMessage(x, kaynak); };
    try {
      if (!/^https:\/\/([a-z0-9-]+\.)*eba\.gov\.tr\//i.test(String(m.adres))) throw 0;
      // EBA'nın ara sunucusu, dosyanın izin başlığı olmayan kopyasını saklayabiliyor; bu ek, izinli kopyayı getirir
      var r = await fetch(m.adres + (m.adres.indexOf('?') < 0 ? '?' : '&') + 'indir=' + location.hostname, { credentials: 'omit' }); if (!r.ok) throw 0;
      var boy = Number(r.headers.get('content-length')) || 0, o = r.body.getReader(), parca = [], alinan = 0, son = 0;
      for (;;) {
        var p = await o.read(); if (p.done) break;
        parca.push(p.value); alinan += p.value.length;
        if (Date.now() - son > 300) { son = Date.now(); de({ islem: 'ilerleme', durum: boy ? '%' + Math.min(100, Math.floor(alinan * 100 / boy)) : Math.round(alinan / 1e6) + ' MB' }); }
      }
      var ilk = new Uint8Array(await new Blob(parca).slice(0, 5).arrayBuffer()); if (String.fromCharCode.apply(null, ilk) !== '%PDF-') throw 0;
      var adres = URL.createObjectURL(new Blob(parca, { type: 'application/pdf' })), a = document.createElement('a');
      a.href = adres; a.download = String(m.ad || 'Kitap').replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 120) + '.pdf';
      document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(adres); }, 60000);
      de({ islem: 'indi' });
    } catch (h) { de({ islem: 'inmedi' }); }
  }
  addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.tur !== 'kitap-pdf' || !IZINLI_UYGULAMA.test(e.origin)) return;
    if (m.islem === 'sor') return e.source.postMessage({ tur: 'kitap-pdf', islem: 'hazir', indir: true }, e.origin);
    if (m.islem === 'indir') return indir(e.source, e.origin, m);
    if (m.islem === 'kapat') return kapat(false);
    if (m.islem === 'ac') {
      if (!IZINLI_ADRES.test(String(m.adres))) return e.source.postMessage({ tur: 'kitap-pdf', islem: 'red' }, e.origin);
      sahip = e.source; sahipAdres = e.origin; ac(String(m.adres), String(m.baslik || 'Kitap').slice(0, 200));
    }
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') kapat(true); });
})();
