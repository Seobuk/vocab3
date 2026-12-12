// v2.42 발표 쉐도잉: 홈 버튼 → 문장 카드 · 재생(반복 · 따라 말할 틈 · 자동 다음) · 속도 · 묶음 · 외움 표시 · 안 외운 것만 · 저장 · 화면을 떠나면 멈춤.
// speechSynthesis 는 가짜(60ms 뒤 onend) — 읽은 문장과 속도를 적어 확인한다.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = path.resolve(__dirname, '..', 'build', 'shots');
fs.mkdirSync(OUT, { recursive: true });
let fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ' — got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want))); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    window.__said = [];
    const fakeSS = { cancel() { this._c = (this._c || 0) + 1; }, speak(u) { const c = this._c; window.__said.push({ t: u.text, r: u.rate }); setTimeout(() => { if (this._c === c && u.onend) u.onend(); }, 60); }, getVoices() { return []; } };
    Object.defineProperty(window, 'speechSynthesis', { value: fakeSS, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  });
  await p.goto(require('url').pathToFileURL(path.resolve(__dirname, '..', 'assets', 'index.html')).href); await p.waitForTimeout(300);
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { const s = window.__vocab.state(); s.settings.themeRandom = false; s.settings.tour = { home: 1 }; window.__vocab.save(); }); await p.reload(); await p.waitForTimeout(300);

  const items = await p.evaluate(() => window.SHADOW_SETS[0].items);
  eq('문장 데이터: id 겹침 없음', new Set(items.map(x => x.id)).size, items.length);
  eq('문장 데이터: 필드', items.every(x => x.e && x.k && x.sp && x.ss && x.rec && /^(open|motive|method|result|flow|close|qa|chair)$/.test(x.g) && (x.aug === 0 || x.aug === 1)), true);
  eq('새 설치 기본 기록', await p.evaluate(() => { const s = window.__vocab.state().shadow; return [s.rate, s.rep, s.gap, s.grp, s.only, s.ko, Object.keys(s.done).length]; }), [0.75, 2, 1, 'all', false, true, 0]);
  eq('홈 버튼: 문장 수', await p.textContent('.review-btn[data-action="shadow"] .rb-n'), String(items.length));
  await p.click('.review-btn[data-action="shadow"]'); await p.waitForTimeout(200);
  eq('화면 열림', await p.evaluate(() => document.querySelector('#view-shadow').classList.contains('active')), true);
  eq('첫 문장', await p.textContent('#shCard .sh-en'), items[0].e);
  eq('해석 보임', await p.textContent('#shCard .sh-ko'), items[0].k);
  eq('번호', await p.textContent('#shCount'), '1 / ' + items.length);
  eq('목록 줄 수', await p.$$eval('#shList .sh-li', x => x.length), items.length);
  eq('보강 표시', await p.evaluate(() => !!document.querySelector('#shCard .sh-aug')), items[0].aug === 1);
  await p.screenshot({ path: OUT + '/shadow-0.png' });

  // 문장 톡 = 한 번 읽기 (현재 속도)
  await p.evaluate(() => { window.__said = []; }); await p.click('#shCard .sh-en'); await p.waitForTimeout(150);
  eq('문장 톡: 한 번 읽기', await p.evaluate(() => window.__said), [{ t: items[0].e, r: 0.75 }]);

  // 재생: 반복 2 · 틈 없음 → 문장마다 2번 읽고 다음 문장
  await p.click('[data-action="sh-gap"][data-v="0"]'); await p.click('[data-action="sh-rate"][data-v="1"]');
  eq('설정 저장', await p.evaluate(() => [window.__vocab.state().shadow.gap, window.__vocab.state().shadow.rate]), [0, 1]);
  await p.evaluate(() => { window.__said = []; }); await p.click('#shPlay'); await p.waitForTimeout(60);
  eq('재생 버튼 → 멈춤', await p.textContent('#shPlay'), '❚❚ 멈춤');
  await p.waitForTimeout(2300);
  const said = await p.evaluate(() => window.__said.map(x => x.t));
  eq('반복 2번 뒤 다음 문장', said.slice(0, 4), [items[0].e, items[0].e, items[1].e, items[1].e]);
  eq('속도 1배로 읽음', await p.evaluate(() => window.__said[0].r), 1);
  eq('지금 문장 위치가 따라감', await p.evaluate(() => window.__vocab.state().shadow.pos.h26 !== undefined), true);
  await p.click('#shPlay'); await p.waitForTimeout(100);
  eq('멈춤', await p.textContent('#shPlay'), '▶ 재생');
  const n0 = await p.evaluate(() => window.__said.length); await p.waitForTimeout(700);
  eq('멈춘 뒤 더 읽지 않음', await p.evaluate(() => window.__said.length), n0);

  // 따라 말할 틈: 1배면 첫 반복 뒤 바로 다음 읽기로 가지 않는다
  await p.click('[data-action="sh-gap"][data-v="1"]'); await p.click('[data-action="sh-rep"][data-v="1"]');
  await p.evaluate(() => { window.__said = []; }); await p.click('#shPlay'); await p.waitForTimeout(400);
  eq('틈 동안 기다림 (한 번만 읽음)', await p.evaluate(() => window.__said.length), 1);
  await p.click('#shPlay');

  // 이전·다음 · 목록에서 고르기
  const cur = await p.textContent('#shCard .sh-en'); const ci = items.findIndex(x => x.e === cur);
  await p.click('[data-action="sh-next"]'); eq('다음', await p.textContent('#shCard .sh-en'), items[ci + 1].e);
  await p.click('[data-action="sh-prev"]'); eq('이전', await p.textContent('#shCard .sh-en'), items[ci].e);
  await p.click('#shList .sh-li:nth-child(5)'); await p.waitForTimeout(100);
  eq('목록에서 고르기', await p.textContent('#shCard .sh-en'), items[4].e);

  // 외움 표시 · 안 외운 것만
  await p.click('#shCard .sh-done'); await p.waitForTimeout(100);
  eq('외움 저장', await p.evaluate(id => !!window.__vocab.state().shadow.done[id], items[4].id), true);
  eq('외움 버튼', await p.textContent('#shCard .sh-done'), '✓ 외웠어요');
  eq('위 숫자', (await p.textContent('.sh-set span')).trim(), '외움 1 / ' + items.length);
  await p.click('[data-action="sh-only"]'); await p.waitForTimeout(100);
  eq('안 외운 것만: 하나 빠짐', await p.$$eval('#shList .sh-li', x => x.length), items.length - 1);
  eq('안 외운 것만: 외운 문장은 안 보임', await p.textContent('#shCard .sh-en') !== items[4].e, true);
  await p.click('#shCard .sh-done'); await p.waitForTimeout(100);
  eq('안 외운 것만에서 외움 → 다음 문장으로', await p.$$eval('#shList .sh-li', x => x.length), items.length - 2);
  await p.click('[data-action="sh-only"]');

  // 묶음(기능별)
  await p.click('[data-action="sh-grp"][data-v="qa"]'); await p.waitForTimeout(100);
  const qa = items.filter(x => x.g === 'qa');
  eq('질의응답 묶음', await p.$$eval('#shList .sh-li', x => x.length), qa.length);
  eq('질의응답 첫 문장', await p.textContent('#shCard .sh-en'), qa[0].e);
  await p.click('[data-action="sh-ko"]'); await p.waitForTimeout(50);
  eq('해석 가리기', await p.evaluate(() => !!document.querySelector('#shCard .sh-ko')), false);
  await p.screenshot({ path: OUT + '/shadow-1-qa.png', fullPage: true });

  // 다시 열어도 기록 유지 · 이상한 기록은 정리
  await p.reload(); await p.waitForTimeout(300);
  eq('다시 열어도 유지', await p.evaluate(() => { const s = window.__vocab.state().shadow; return [s.grp, s.ko, s.rep, Object.keys(s.done).length]; }), ['qa', false, 1, 2]);
  await p.evaluate(() => { const s = window.__vocab.state(); s.shadow = { done: { a: 'x', b: 5 }, rate: 7, rep: 9, gap: 'z', grp: 'nope', pos: [] }; window.__vocab.save(); }); await p.reload(); await p.waitForTimeout(300);
  eq('이상한 기록 정리', await p.evaluate(() => { const s = window.__vocab.state().shadow; return [Object.keys(s.done), s.rate, s.rep, s.gap, s.grp, Array.isArray(s.pos)]; }), [['b'], 0.75, 2, 1, 'all', false]);
  await p.evaluate(() => { const s = window.__vocab.state(); delete s.shadow; window.__vocab.save(); }); await p.reload(); await p.waitForTimeout(300);
  eq('예전 버전 기록(쉐도잉 없음) → 기본값', await p.evaluate(() => window.__vocab.state().shadow.rate), 0.75);

  // v2.43: 재생 중 다음 문장으로 넘어가도 화면이 목록 쪽으로 내려가지 않는다 (목록 줄 scrollIntoView 가 위 카드를 밀어 올렸다)
  await p.click('.review-btn[data-action="shadow"]'); await p.waitForTimeout(150);
  const scr = () => p.evaluate(() => Math.max(document.querySelector('#view-shadow').scrollTop, document.querySelector('#app').scrollTop, document.scrollingElement.scrollTop, window.scrollY));
  await p.click('[data-action="sh-gap"][data-v="0"]'); await p.click('[data-action="sh-rep"][data-v="1"]');
  eq('목록이 화면보다 길다 (스크롤 가능)', await p.evaluate(() => { const v = document.querySelector('#view-shadow'); return v.scrollHeight > v.clientHeight + 200; }), true);
  const c0 = await p.textContent('#shCount');
  await p.click('#shPlay'); await p.waitForTimeout(1800);
  eq('자동으로 다음 문장으로 넘어감', await p.textContent('#shCount') !== c0, true);
  eq('자동 다음: 화면 안 내려감', await scr(), 0);
  await p.click('[data-action="sh-next"]'); await p.waitForTimeout(150); await p.click('[data-action="sh-next"]'); await p.waitForTimeout(150);
  eq('재생 중 다음 버튼: 화면 안 내려감', await scr(), 0);
  eq('포커스가 목록으로 안 감', await p.evaluate(() => !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#shList'))), true);
  eq('목록의 지금 문장 표시는 따라감', await p.evaluate(() => { const on = document.querySelectorAll('#shList .sh-li.on'); return on.length === 1 && on[0].querySelector('.sh-li-e').textContent === document.querySelector('#shCard .sh-en').textContent; }), true);
  await p.click('#shPlay'); await p.waitForTimeout(100);
  await p.evaluate(() => window.__appBack()); await p.waitForTimeout(100);

  // 화면을 떠나면 멈춘다
  await p.click('.review-btn[data-action="shadow"]'); await p.waitForTimeout(150);
  await p.click('#shPlay'); await p.waitForTimeout(80);
  await p.evaluate(() => window.__appBack()); await p.waitForTimeout(100);
  const n1 = await p.evaluate(() => window.__said.length); await p.waitForTimeout(800);
  eq('뒤로 가면 멈춤', await p.evaluate(() => window.__said.length), n1);
  eq('홈으로', await p.evaluate(() => document.querySelector('#view-home').classList.contains('active')), true);

  eq('페이지 오류 없음', errs, []);
  await b.close();
  console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
