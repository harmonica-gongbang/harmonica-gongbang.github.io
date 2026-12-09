/* ───────────────────────────────────────────────
   광고 설정 — 이 파일만 고치면 모든 페이지에 적용됩니다.
   광고 자리(위치)는 3곳입니다:
     'tool-below'  : 악보 만들기 아래
     'songs-below' : 곡 찾기 아래
     'article'     : 가이드·소개 글 중간
   한 자리에 애드센스와 애드핏이 모두 설정돼 있으면 애드센스를 씁니다.
   ─────────────────────────────────────────────── */
(function () {

  /* ① 카카오 애드핏 ----------------------------------------------
     애드핏 > 광고단위 생성 후 받은 'DAN-'으로 시작하는 광고단위 ID를 넣으세요.
     pc는 화면이 넓을 때(768px 이상), mobile은 휴대폰에서 쓰입니다.
     한쪽만 넣으면 그 크기 하나만 쓰고, 화면보다 크면 자동으로 숨깁니다.
     크기(w, h)는 광고단위를 만들 때 고른 크기와 반드시 같아야 합니다. */
  var ADFIT = {
    'tool-below':  { pc: { unit: '', w: 728, h: 90 }, mobile: { unit: '', w: 320, h: 100 } },
    'songs-below': { pc: { unit: '', w: 728, h: 90 }, mobile: { unit: '', w: 320, h: 100 } },
    'article':     { pc: { unit: '', w: 300, h: 250 }, mobile: { unit: '', w: 300, h: 250 } }
  };

  /* ② 구글 애드센스 (도메인 연결 후) -------------------------------
     CLIENT: 게시자 ID (ca-pub-로 시작), SLOTS: 광고 단위 ID(숫자) */
  var CLIENT = 'ca-pub-0000000000000000';
  var SLOTS = { 'tool-below': '', 'songs-below': '', 'article': '' };

  /* ---------------------------------------------------------------- */
  var adsenseOn = /^ca-pub-\d{16}$/.test(CLIENT) && !/^ca-pub-0+$/.test(CLIENT);
  var adfitLoaded = false, adsenseLoaded = false;

  function loadScript(src, cross) {
    var s = document.createElement('script');
    s.async = true; s.src = src;
    if (cross) s.crossOrigin = 'anonymous';
    document.head.appendChild(s);
  }

  function pickAdfit(cfg, box) {
    if (!cfg) return null;
    var room = box.parentElement ? box.parentElement.clientWidth : window.innerWidth;
    var wide = window.innerWidth >= 768;
    var order = wide ? [cfg.pc, cfg.mobile] : [cfg.mobile, cfg.pc];
    for (var i = 0; i < order.length; i++) {
      var o = order[i];
      if (o && /^DAN-[\w-]+$/.test(o.unit) && o.w <= Math.max(room, 320)) return o;
    }
    return null;
  }

  function setup() {
    document.querySelectorAll('.ad').forEach(function (b) {
      var pos = b.getAttribute('data-pos');

      if (adsenseOn && SLOTS[pos]) {
        if (!adsenseLoaded) { loadScript('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT, true); adsenseLoaded = true; }
        var ins = document.createElement('ins');
        ins.className = 'adsbygoogle';
        ins.style.display = 'block';
        ins.setAttribute('data-ad-client', CLIENT);
        ins.setAttribute('data-ad-slot', SLOTS[pos]);
        ins.setAttribute('data-ad-format', 'auto');
        ins.setAttribute('data-full-width-responsive', 'true');
        b.appendChild(ins); b.hidden = false;
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
        return;
      }

      var f = pickAdfit(ADFIT[pos], b);
      if (f) {
        var k = document.createElement('ins');
        k.className = 'kakao_ad_area';
        k.style.display = 'none';
        k.setAttribute('data-ad-unit', f.unit);
        k.setAttribute('data-ad-width', String(f.w));
        k.setAttribute('data-ad-height', String(f.h));
        b.appendChild(k); b.hidden = false;
        b.style.minHeight = (f.h + 24) + 'px';
        if (!adfitLoaded) { loadScript('https://t1.daumcdn.net/kas/static/ba.min.js'); adfitLoaded = true; }
        return;
      }

      b.hidden = true;
    });

    /* 애드센스 승인 전에도 사이트 심사용 코드는 불러옵니다(자동 광고용). */
    if (adsenseOn && !adsenseLoaded) loadScript('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
