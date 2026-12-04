/* DFO Signalen – artikelen selecteren en downloaden als Spotler-HTML, Word (.docx) of PDF.
   Werkt op elke pagina met <article class="item"> (kop h2, optioneel .label, alinea's p, bronknop a.bron, optioneel p.verdiep)
   en optioneel een agenda met .cursus-kaarten. */
(function () {
  'use strict';
  var items = Array.prototype.slice.call(document.querySelectorAll('article.item'));
  if (!items.length) return;

  var BLAUW = '#0c5fa8';
  var titel = (document.querySelector('.hero h1') || {}).textContent || 'DFO Signalen';
  var sub = ((document.querySelector('.hero p') || {}).innerText || '').replace(/\s*\n\s*/g, ' · ').trim();
  var banner = document.body.getAttribute('data-banner') || '';
  var basis = location.href.replace(/[#?].*$/, '').replace(/[^\/]*$/, '');
  var bestandsnaam = (document.title || 'DFO-Signalen').replace(/[–—]/g, '-').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-');

  /* ---------- selectievakjes ---------- */
  items.forEach(function (art, i) {
    if (!art.id) art.id = 'artikel-' + (i + 1);
    var lab = document.createElement('label');
    lab.className = 'kies';
    lab.innerHTML = '<input type="checkbox" class="kies-cb"> <span>Selecteer dit artikel</span>';
    art.insertBefore(lab, art.firstChild);
    lab.querySelector('input').addEventListener('change', function () {
      art.classList.toggle('gekozen', this.checked);
      bijwerken();
    });
  });

  /* ---------- werkbalk ---------- */
  var balk = document.createElement('div');
  balk.className = 'selectiebalk';
  balk.innerHTML =
    '<div class="sb-in">' +
    '<span class="sb-teller"><strong>0</strong> van ' + items.length + ' geselecteerd</span>' +
    '<button type="button" data-actie="alles">Alles</button>' +
    '<button type="button" data-actie="geen">Wissen</button>' +
    (document.querySelector('.cursus') ? '<label class="sb-opl"><input type="checkbox" checked> Opleidingen meenemen</label>' : '') +
    '<span class="sb-spacer"></span>' +
    '<button type="button" class="sb-dl" data-actie="mach3" disabled>Mach3</button>' +
    '<button type="button" class="sb-dl" data-actie="spotler" disabled>Spotler</button>' +
    '<button type="button" class="sb-dl" data-actie="word" disabled>Word</button>' +
    '<button type="button" class="sb-dl" data-actie="pdf" disabled>PDF</button>' +
    '</div>';
  document.body.appendChild(balk);
  document.body.classList.add('heeft-selectiebalk');

  balk.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var a = b.getAttribute('data-actie');
    if (a === 'alles' || a === 'geen') {
      items.forEach(function (art) {
        var cb = art.querySelector('.kies-cb');
        cb.checked = a === 'alles';
        art.classList.toggle('gekozen', cb.checked);
      });
      bijwerken();
    } else exporteer(a, gekozen(), metOpleidingen(), true);
  });

  /* knoppen elders op de pagina: <a data-export="mach3|spotler|word|pdf"> exporteert alle artikelen */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-export]');
    if (!b) return;
    e.preventDefault();
    exporteer(b.getAttribute('data-export'), items, true, false);
  });

  function exporteer(soort, lijst, opl, selectie) {
    if (!lijst.length) return;
    if (soort === 'spotler') downloadSpotler(lijst, opl);
    else if (soort === 'word') downloadWord(lijst, opl);
    else if (soort === 'mach3') downloadMach3(lijst, opl);
    else if (soort === 'pdf') printPdf(selectie, opl);
  }

  function gekozen() { return items.filter(function (a) { return a.classList.contains('gekozen'); }); }
  function metOpleidingen() { var c = balk.querySelector('.sb-opl input'); return !!(c && c.checked); }
  function bijwerken() {
    var n = gekozen().length;
    balk.querySelector('.sb-teller strong').textContent = n;
    balk.querySelectorAll('.sb-dl').forEach(function (b) { b.disabled = n === 0; });
  }

  /* ---------- inhoud uitlezen ---------- */
  function abs(u) { try { return new URL(u, location.href).href; } catch (e) { return u; } }
  function lees(art) {
    var o = { label: '', kop: '', alineas: [], bron: null, verdiep: null };
    var l = art.querySelector('.label'); if (l) o.label = l.textContent.trim();
    var h = art.querySelector('h2'); if (h) o.kop = h.textContent.trim();
    art.querySelectorAll('p').forEach(function (p) {
      if (p.classList.contains('verdiep')) {
        var va = p.querySelector('a');
        o.verdiep = { tekst: p.textContent.replace(/^\s*Verdiep je kennis:\s*/i, '').trim(), url: va ? abs(va.getAttribute('href')) : '' };
      } else if (!p.closest('.kies')) {
        o.alineas.push(p.innerHTML.trim());
      }
    });
    var b = art.querySelector('a.btn');
    if (b) o.bron = { tekst: b.textContent.trim(), url: abs(b.getAttribute('href')) };
    return o;
  }
  function leesOpleidingen() {
    return Array.prototype.slice.call(document.querySelectorAll('.cursus')).map(function (c) {
      var img = c.querySelector('img'), a = c.querySelector('a');
      var txt = function (s) { var e = c.querySelector(s); return e ? e.textContent.trim() : ''; };
      return { datum: txt('.datum'), soort: txt('.soort'), titel: txt('h3'), extra: txt('.docentnaam'),
               img: img ? abs(img.getAttribute('src')) : '', url: a ? abs(a.getAttribute('href')) : '' };
    });
  }
  function platteTekst(html) { var d = document.createElement('div'); d.innerHTML = html; return d.textContent; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function bewaar(naam, inhoud, type) {
    var blob = inhoud instanceof Blob ? inhoud : new Blob([inhoud], { type: type });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = naam;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ---------- Spotler (e-mail-HTML) ---------- */
  function knop(url, tekst, klein) {
    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="' + BLAUW + '" style="border-radius:6px;">' +
      '<a target="_blank" rel="noopener" href="' + esc(url) + '" style="display:inline-block; padding:' + (klein ? '9px 16px' : '12px 20px') +
      '; font-family:Arial, Helvetica, sans-serif; font-size:' + (klein ? 13 : 14) + 'px; font-weight:bold; color:#ffffff; text-decoration:none; border-radius:6px;">' +
      esc(tekst) + ' →</a></td></tr></table>';
  }
  function downloadSpotler(lijst, opl) {
    var arts = lijst.map(lees);
    var P = 'font-family:Arial, Helvetica, sans-serif; color:#333333;';
    var h = [];
    h.push('<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">' +
      '<title>' + esc(titel) + '</title>' +
      '<!-- Spotler-export (' + arts.length + ' artikelen) – importeer als eigen HTML-bericht in Spotler Mail+. Linktypes en afmeldlink stel je in Spotler in. -->' +
      '<style>body{margin:0;padding:0;}a{color:' + BLAUW + ';}@media only screen and (max-width:620px){.container{width:100%!important;}.px{padding-left:20px!important;padding-right:20px!important;}.banner{width:100%!important;height:auto!important;}}</style>' +
      '</head><body style="margin:0; padding:0; background-color:#f4f5f7;">');
    h.push('<div style="display:none; max-height:0; overflow:hidden; mso-hide:all;">' + esc(arts.map(function (a) { return a.kop; }).join(' · ').slice(0, 140)) + '</div>');
    h.push('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f5f7;"><tr><td align="center" style="padding:20px 10px;">');
    h.push('<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px; background-color:#ffffff;">');
    h.push('<tr><td class="px" align="right" style="padding:10px 30px; ' + P + ' font-size:12px; color:#666666;"><a target="_blank" rel="noopener" href="' + esc(basis) + '" style="color:#666666;">Bekijk online</a></td></tr>');
    if (banner) {
      h.push('<tr><td><img class="banner" src="' + esc(abs(banner)) + '" width="600" alt="' + esc(titel) + '" style="display:block; width:600px; max-width:100%; height:auto; border:0;"></td></tr>');
    } else {
      h.push('<tr><td bgcolor="' + BLAUW + '" class="px" style="padding:32px 30px; font-family:Arial, Helvetica, sans-serif; color:#ffffff;">' +
        '<p style="margin:0; font-size:28px; line-height:34px; font-weight:bold; color:#ffffff;">' + esc(titel) + '</p>' +
        (sub ? '<p style="margin:6px 0 0; font-size:15px; color:#ffffff;">' + esc(sub) + '</p>' : '') + '</td></tr>');
    }
    h.push('<tr><td class="px" style="padding:28px 30px 8px; ' + P + ' font-size:16px; line-height:24px;"><strong>Alsjeblieft!</strong> Jouw wekelijkse update met signalen uit de markt, speciaal voor onafhankelijk financieel adviseurs.</td></tr>');
    arts.forEach(function (a) {
      var r = '<tr><td class="px" style="padding:30px 30px 0; ' + P + '">';
      if (a.label) r += '<p style="margin:0 0 4px; font-size:11px; font-weight:bold; letter-spacing:1px; text-transform:uppercase; color:#616e7c;">' + esc(a.label) + '</p>';
      r += '<h2 style="margin:0 0 12px; font-size:22px; line-height:28px; color:#1f2933;">' + esc(a.kop) + '</h2>';
      a.alineas.forEach(function (p) { r += '<p style="margin:0 0 12px; font-size:15px; line-height:23px; color:#333333;">' + p.replace(/<a /g, '<a target="_blank" rel="noopener" style="color:' + BLAUW + ';" ') + '</p>'; });
      if (a.bron) r += '<div style="margin-top:4px;">' + knop(a.bron.url, a.bron.tekst) + '</div>';
      if (a.verdiep) r += '<p style="margin:12px 0 0; font-size:14px; line-height:20px; color:#333333;"><strong>Verdiep je kennis:</strong> <a target="_blank" rel="noopener" href="' + esc(a.verdiep.url) + '" style="color:' + BLAUW + ';">' + esc(a.verdiep.tekst) + '</a></p>';
      h.push(r + '</td></tr>');
    });
    if (opl) {
      var opl = leesOpleidingen();
      if (opl.length) {
        var r = '<tr><td class="px" style="padding:36px 30px 0; ' + P + '"><h2 style="margin:0 0 12px; font-size:22px; line-height:28px; color:#1f2933;">Aanstaande opleidingen</h2>';
        opl.forEach(function (o) {
          r += '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f7fa; border-top:4px solid ' + BLAUW + '; margin:0 0 14px;"><tr>' +
            (o.img ? '<td valign="top" width="126" style="padding:16px 0 16px 16px;"><img src="' + esc(o.img) + '" width="110" alt="" style="display:block; width:110px; height:auto; border:0; border-radius:6px;"></td>' : '') +
            '<td valign="top" style="padding:16px; ' + P + '">' +
            '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="' + BLAUW + '" style="border-radius:12px; padding:4px 12px; font-family:Arial, Helvetica, sans-serif; font-size:12px; font-weight:bold; color:#ffffff;">' + esc(o.datum) + '</td></tr></table>' +
            (o.soort ? '<p style="margin:10px 0 2px; font-size:11px; font-weight:bold; letter-spacing:1px; text-transform:uppercase; color:#616e7c;">' + esc(o.soort) + '</p>' : '') +
            '<p style="margin:0 0 6px; font-size:16px; line-height:21px; font-weight:bold; color:#1f2933;">' + esc(o.titel) + '</p>' +
            (o.extra ? '<p style="margin:0 0 12px; font-size:14px; line-height:20px; color:#333333;">' + esc(o.extra) + '</p>' : '') +
            (o.url ? knop(o.url, 'Bekijk de opleiding', true) : '') + '</td></tr></table>';
        });
        h.push(r + '</td></tr>');
      }
    }
    h.push('<tr><td class="px" style="padding:30px 30px 32px; ' + P + '"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background-color:#f5f7fa; border-left:4px solid ' + BLAUW + '; padding:20px; ' + P + '">' +
      '<h2 style="margin:0 0 8px; font-size:18px; line-height:24px; color:#1f2933;">Ook een signaal voor het onafhankelijk intermediair delen?</h2>' +
      '<p style="margin:0; font-size:15px; line-height:23px; color:#333333;">Laat het ons weten via <a href="mailto:signalen@dfobv.nl" style="color:' + BLAUW + ';">signalen@dfobv.nl</a> of bel naar 033 258 04 60.</p></td></tr></table></td></tr>');
    h.push('<tr><td class="px" align="center" bgcolor="' + BLAUW + '" style="padding:24px 30px; font-family:Arial, Helvetica, sans-serif; font-size:12px; line-height:18px; color:#ffffff;">Jouw wekelijkse update met signalen uit de markt, speciaal voor onafhankelijk financieel adviseurs.<br>Bureau DFO · 033 258 04 60 · <a target="_blank" rel="noopener" href="https://www.dfosignalen.nl" style="color:#ffffff;">www.dfosignalen.nl</a><br><br><!-- Plaats hier in Spotler de afmeldlink en de link naar de profielpagina --></td></tr>');
    h.push('</table></td></tr></table></body></html>');
    bewaar('spotler-' + bestandsnaam + (lijst.length === items.length ? '' : '-selectie') + '.html', h.join('\n'), 'text/html;charset=utf-8');
  }

  /* ---------- Mach3 (HTML-fragment voor Blokcode, alleen inline stijlen) ---------- */
  function downloadMach3(lijst, opl) {
    var arts = lijst.map(lees);
    var KNOP = 'display:inline-block; background:' + BLAUW + '; color:#ffffff; text-decoration:none; font-weight:600; padding:12px 20px; border-radius:6px; font-size:15px; line-height:1.3;';
    var h = [];
    h.push('<!-- DFO Signalen – export voor Mach3 (' + arts.length + ' artikelen, ' + new Date().toLocaleDateString('nl-NL') + ').');
    h.push('     Plak alles vanaf <div class="dfo-signalen-export"> in het tabblad HTML van Blokcode in Mach3Blocks.');
    h.push('     Alle opmaak staat inline: er is geen LESS of JavaScript nodig en je eigen huisstijl (lettertype) blijft gelden.');
    h.push('     Afbeeldingen staan op sheiladfo.github.io; zet ze eventueel in de Mach3-afbeeldingenbibliotheek en pas de src aan. -->');
    h.push('<div class="dfo-signalen-export" style="max-width:860px; margin:0 auto; font-family:inherit; color:#1f2933; line-height:1.7;">');
    arts.forEach(function (a) {
      var r = '<div class="dfo-artikel" style="margin:0 0 44px;">';
      if (a.label) r += '<p style="margin:0 0 4px; font-size:12px; font-weight:600; letter-spacing:.08em; text-transform:uppercase; color:' + BLAUW + ';">' + esc(a.label) + '</p>';
      r += '<h2 style="margin:0 0 14px; font-size:25px; line-height:1.3; color:#1f2933;">' + esc(a.kop) + '</h2>';
      a.alineas.forEach(function (p) { r += '<p style="margin:0 0 14px;">' + p.replace(/<a /g, '<a target="_blank" rel="noopener" style="color:' + BLAUW + ';" ') + '</p>'; });
      if (a.bron) r += '<p style="margin:6px 0 0;"><a target="_blank" rel="noopener" href="' + esc(a.bron.url) + '" style="' + KNOP + '">' + esc(a.bron.tekst) + '</a></p>';
      if (a.verdiep) r += '<p style="margin:16px 0 0; padding:10px 14px; background:#eef5fb; border-left:3px solid ' + BLAUW + '; border-radius:4px; font-size:14px;"><strong>Verdiep je kennis:</strong> <a target="_blank" rel="noopener" href="' + esc(a.verdiep.url) + '" style="color:' + BLAUW + ';">' + esc(a.verdiep.tekst) + '</a></p>';
      h.push(r + '</div>');
    });
    if (opl) {
      var lijstOpl = leesOpleidingen();
      if (lijstOpl.length) {
        var r = '<div class="dfo-opleidingen" style="margin:0 0 44px;"><h2 style="margin:0 0 6px; font-size:26px; line-height:1.3; color:#1f2933;">Aanstaande opleidingen van DFO Opleidingen</h2>' +
          '<p style="margin:0 0 18px;">Blijf vakbekwaam en haal je PE-punten. Dit zijn de eerstvolgende opleidingen.</p>' +
          '<div style="display:flex; flex-wrap:wrap; gap:20px;">';
        lijstOpl.forEach(function (o) {
          r += '<div style="flex:1 1 240px; max-width:100%; display:flex; flex-direction:column; background:#f5f7fa; border-radius:10px; overflow:hidden; border-top:4px solid ' + BLAUW + ';">' +
            (o.img ? '<img src="' + esc(o.img) + '" alt="' + esc(o.titel) + '" style="display:block; width:100%; height:150px; object-fit:cover;">' : '') +
            '<div style="display:flex; flex-direction:column; flex:1; padding:16px 18px 18px;">' +
            '<span style="align-self:flex-start; background:' + BLAUW + '; color:#ffffff; font-weight:600; font-size:13px; padding:4px 12px; border-radius:999px; margin-bottom:10px;">' + esc(o.datum) + '</span>' +
            (o.soort ? '<span style="font-size:12px; font-weight:600; letter-spacing:.06em; text-transform:uppercase; color:#616e7c;">' + esc(o.soort) + '</span>' : '') +
            '<h3 style="margin:2px 0 8px; font-size:16px; line-height:1.35; color:#1f2933;">' + esc(o.titel) + '</h3>' +
            (o.extra ? '<p style="margin:0 0 14px; font-size:13px; color:#333333;">' + esc(o.extra) + '</p>' : '') +
            (o.url ? '<a target="_blank" rel="noopener" href="' + esc(o.url) + '" style="margin-top:auto; align-self:flex-start; ' + KNOP + ' padding:9px 16px; font-size:13px;">Bekijk de opleiding</a>' : '') +
            '</div></div>';
        });
        h.push(r + '</div><p style="margin:22px 0 0;"><a target="_blank" rel="noopener" href="https://www.dfobv.nl/agenda/" style="display:inline-block; background:#ffffff; color:' + BLAUW + '; border:2px solid ' + BLAUW + '; text-decoration:none; font-weight:600; padding:10px 18px; border-radius:6px; font-size:14px;">Bekijk de volledige agenda</a></p></div>');
      }
    }
    h.push('<div style="background:#f5f7fa; border-left:4px solid ' + BLAUW + '; padding:24px; border-radius:6px;"><h2 style="margin:0 0 8px; font-size:22px; line-height:1.3; color:#1f2933;">Ook een signaal voor het onafhankelijk intermediair delen?</h2>' +
      '<p style="margin:0;">Laat het ons weten via <a href="mailto:signalen@dfobv.nl" style="color:' + BLAUW + ';">signalen@dfobv.nl</a> of bel naar 033 258 04 60.</p></div>');
    h.push('</div>');
    bewaar('mach3-' + bestandsnaam + (lijst.length === items.length ? '' : '-selectie') + '.html', h.join('\n'), 'text/html;charset=utf-8');
  }

  /* ---------- Word (.docx, zonder externe bibliotheek) ---------- */
  var crcTabel = (function () { var t = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = crcTabel[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(bestanden) { // [{naam, data:Uint8Array}] – methode 'stored'
    var enc = new TextEncoder(), delen = [], centraal = [], offset = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    bestanden.forEach(function (f) {
      var naam = enc.encode(f.naam), crc = crc32(f.data), len = f.data.length;
      var kop = [].concat([0x50, 0x4b, 0x03, 0x04], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(len), u32(len), u16(naam.length), u16(0));
      delen.push(new Uint8Array(kop), naam, f.data);
      centraal.push(new Uint8Array([].concat([0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(len), u32(len), u16(naam.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), naam);
      offset += kop.length + naam.length + len;
    });
    var cdLen = centraal.reduce(function (s, x) { return s + x.length; }, 0);
    var eind = new Uint8Array([].concat([0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(bestanden.length), u16(bestanden.length), u32(cdLen), u32(offset), u16(0)));
    return new Blob(delen.concat(centraal, [eind]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function downloadWord(lijst, opl) {
    var arts = lijst.map(lees), rels = [], enc = new TextEncoder();
    function x(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function run(t, rpr) { return '<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>' + (rpr || '') + '</w:rPr><w:t xml:space="preserve">' + x(t) + '</w:t></w:r>'; }
    function p(t, rpr, ppr) { return '<w:p><w:pPr>' + (ppr || '<w:spacing w:after="160" w:line="300" w:lineRule="auto"/>') + '</w:pPr>' + run(t, rpr) + '</w:p>'; }
    function link(t, url, voor) {
      var id = 'rId' + (100 + rels.length); rels.push([id, url]);
      return '<w:p><w:pPr><w:spacing w:after="240"/></w:pPr>' + (voor ? run(voor, '<w:b/>') : '') +
        '<w:hyperlink r:id="' + id + '">' + run(t, '<w:b/><w:color w:val="0C5FA8"/><w:u w:val="single"/>') + '</w:hyperlink></w:p>';
    }
    var band = '<w:shd w:val="clear" w:color="auto" w:fill="0C5FA8"/><w:spacing w:before="0" w:after="0"/>';
    var H2 = '<w:b/><w:color w:val="1F2933"/><w:sz w:val="30"/>';
    var b = [];
    b.push(p(titel, '<w:b/><w:color w:val="FFFFFF"/><w:sz w:val="44"/>', band));
    if (sub) b.push(p(sub, '<w:b/><w:color w:val="FFFFFF"/><w:sz w:val="24"/>', band));
    b.push(p('', '', '<w:spacing w:after="200"/>'));
    arts.forEach(function (a) {
      if (a.label) b.push(p(a.label.toUpperCase(), '<w:b/><w:color w:val="616E7C"/><w:sz w:val="18"/>', '<w:keepNext/><w:spacing w:before="240" w:after="40"/>'));
      b.push(p(a.kop, H2, '<w:keepNext/><w:spacing w:before="' + (a.label ? 0 : 240) + '" w:after="120"/>'));
      a.alineas.forEach(function (t) { b.push(p(platteTekst(t))); });
      if (a.bron) b.push(link(a.bron.tekst + ' →', a.bron.url));
      if (a.verdiep) b.push(link(a.verdiep.tekst, a.verdiep.url, 'Verdiep je kennis: '));
    });
    if (opl) {
      var opl = leesOpleidingen();
      if (opl.length) {
        b.push(p('Aanstaande opleidingen', H2, '<w:keepNext/><w:spacing w:before="240" w:after="120"/>'));
        opl.forEach(function (o) { b.push(link(o.datum + ' – ' + (o.soort ? o.soort + ': ' : '') + o.titel + (o.extra ? ' (' + o.extra + ')' : ''), o.url || 'https://www.dfobv.nl/agenda/')); });
      }
    }
    b.push(p('Ook een signaal voor het onafhankelijk intermediair delen?', H2, '<w:keepNext/><w:spacing w:before="240" w:after="120"/>'));
    b.push(p('Laat het ons weten via signalen@dfobv.nl of bel naar 033 258 04 60.'));
    b.push(p('Bureau DFO · www.dfosignalen.nl', '<w:color w:val="666666"/><w:sz w:val="18"/>'));
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' +
      b.join('') + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      rels.map(function (r) { return '<Relationship Id="' + r[0] + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="' + x(r[1]).replace(/"/g, '&quot;') + '" TargetMode="External"/>'; }).join('') + '</Relationships>';
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
    var root = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
    bewaar(bestandsnaam + (lijst.length === items.length ? '' : '-selectie') + '.docx', zip([
      { naam: '[Content_Types].xml', data: enc.encode(ct) },
      { naam: '_rels/.rels', data: enc.encode(root) },
      { naam: 'word/document.xml', data: enc.encode(doc) },
      { naam: 'word/_rels/document.xml.rels', data: enc.encode(docRels) }
    ]));
  }

  /* ---------- PDF (afdrukken van de selectie) ---------- */
  function printPdf(selectie, opl) {
    if (selectie) document.body.classList.add('print-selectie');
    document.body.classList.toggle('print-zonder-opleidingen', !opl);
    var oud = document.title;
    document.title = bestandsnaam + (selectie ? '-selectie' : '');
    setTimeout(function () {
      window.print();
      document.title = oud;
      document.body.classList.remove('print-selectie', 'print-zonder-opleidingen');
    }, 50);
  }
})();
