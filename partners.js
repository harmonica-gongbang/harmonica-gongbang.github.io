/* ───────────────────────────────────────────────
   쿠팡 파트너스 설정 — 이 파일만 고치면 됩니다.
   쿠팡 파트너스 > 링크 생성에서 만든 단축 링크(https://link.coupang.com/a/...)를
   아래 각 항목의 link에 붙여 넣으세요.
   - link가 비어 있는 카드는 숨겨집니다.
   - 하나도 채우지 않으면 '추천 하모니카' 상자와 안내 문구 전체가 숨겨집니다.
   - name / note는 자유롭게 바꿔도 됩니다. (실제 상품 이름으로 바꾸는 것을 추천)
   ─────────────────────────────────────────────── */
(function () {
  var ITEMS = [
    { key: 'diatonic',  name: '10홀 다이아토닉 C키', note: '포크·블루스·가요. 처음 한 개를 산다면', link: '' },
    { key: 'tremolo',   name: '삼익악기 트레몰로 24홀 C키 프리미엄 세트', note: '동요·가요·찬송가 멜로디에 잘 맞는 입문 세트', link: 'https://link.coupang.com/a/jkWHiSn6Jg' },
    { key: 'chromatic', name: '호너 270 디럭스 크로매틱 12홀 C키', note: '재즈·클래식, 슬라이드로 모든 반음 연주', link: 'https://link.coupang.com/a/jkWOI7xwGW' },
    { key: 'extra',     name: '하모니카 교본·케이스', note: '연습과 보관에 함께 쓰기 좋은 것', link: '' }
  ];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function setup() {
    var box = document.getElementById('picks');
    if (!box) return;
    var list = box.querySelector('.picks-list');
    var ok = ITEMS.filter(function (it) { return /^https:\/\/(link\.coupang\.com|www\.coupang\.com|coupa\.ng)\//.test(it.link); });
    if (!ok.length) { box.hidden = true; return; }
    list.innerHTML = ok.map(function (it) {
      return '<a class="pick" href="' + esc(it.link) + '" target="_blank" rel="sponsored noopener">' +
        '<strong>' + esc(it.name) + '</strong><span>' + esc(it.note) + '</span><em>쿠팡에서 보기 →</em></a>';
    }).join('');
    box.hidden = false;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
