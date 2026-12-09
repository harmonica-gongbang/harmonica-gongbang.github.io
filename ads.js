/* ───────────────────────────────────────────────
   구글 애드센스 설정 — 이 파일만 고치면 모든 페이지에 적용됩니다.
   1) CLIENT: 애드센스에서 받은 게시자 ID (ca-pub-로 시작)
   2) SLOTS : 애드센스 > 광고 > 광고 단위별로 만든 '광고 단위 ID'(숫자)
      비워 두면 그 자리는 숨겨지고, 자동 광고만 켜 둔 경우에도 사이트는 정상 동작합니다.
   ID를 넣기 전(0000…)에는 광고 코드를 전혀 불러오지 않습니다.
   ─────────────────────────────────────────────── */
(function () {
  var CLIENT = 'ca-pub-0000000000000000';
  var SLOTS = {
    'tool-below': '',   // 악보 만들기 아래
    'songs-below': '',  // 곡 찾기 아래
    'article': ''       // 가이드·소개 글 중간
  };

  var ready = /^ca-pub-\d{16}$/.test(CLIENT) && !/^ca-pub-0+$/.test(CLIENT);

  function setup() {
    var boxes = document.querySelectorAll('.ad');
    if (!ready) { boxes.forEach(function (b) { b.hidden = true; }); return; }

    var s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT;
    document.head.appendChild(s);

    boxes.forEach(function (b) {
      var slot = SLOTS[b.getAttribute('data-pos')];
      if (!slot) { b.hidden = true; return; }
      b.hidden = false;
      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.setAttribute('data-ad-client', CLIENT);
      ins.setAttribute('data-ad-slot', slot);
      ins.setAttribute('data-ad-format', 'auto');
      ins.setAttribute('data-full-width-responsive', 'true');
      b.appendChild(ins);
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
