# 3단계 단어장 (vocab3) — Claude Code 작업 지침

박진영식 3단계 단어장(새 단어장 → 외운 단어장 → 완전 암기장 → 졸업) 영어 단어 학습 안드로이드 앱 + AI 회화 연습(v2.38: 무료 Gemini 키 먼저 → 안 되면 OpenRouter, 유튜브 정리는 Gemini 만).
공개 저장소 github.com/Seobuk/vocab3 (소스 MIT · 배포 APK 는 NewPipeExtractor 때문에 GPL-3.0 — THIRD_PARTY_NOTICES.md).
상용 금지는 GPL 과 충돌해서 걸 수 없다 → README 에 "상업적 이용 자제" 부탁 문구만 (사용자 결정 2026-09-25, 법적 효력 없음). 배포는 GitHub Releases 의 APK — 폰(Galaxy Z Fold)은 Obtainium 으로 자동 업데이트.
**이 PC(윈도우)의 개발 에이전트가 개발·빌드·테스트·릴리스를 맡는다.** 현재 개발 버전 v2.43 (versionCode 67).

## 구조 (Gradle/Android Studio 없음 — 스크립트 빌드)
- `AndroidManifest.xml` — versionCode / versionName. 릴리스마다 versionCode +1, versionName = 앱 버전 (`/ship` 이 해 줌).
- `src/kr/hyunuk/vocab3/MainActivity.java` — WebView 래퍼 + JS 브릿지(`window.Android`): 저장(SharedPreferences)·TTS·공유·파일·뒤로가기·시스템바·
  Gemini HTTP(`aiCall` → `window.onAiResult`)·음성인식(`sttStart/sttStop/sttCancel` → `onStt/onSttPartial/onSttError/onSttState`).
  **Java 1.8 문법만** (람다·스트림·var 금지 — dx 호환 유지). 새 브릿지 메서드는 `@JavascriptInterface`, JS 로 돌려줄 땐 `runJs()` + `jsString()`.
  - 앱 화면은 `https://kr.hyunuk.vocab3/` 로 서빙된다 (`shouldInterceptRequest` → assets). file:// 은 Referer 가 없어 유튜브 임베드가 오류 153.
  - **브릿지 토큰**: 브릿지는 유튜브 iframe·광고 프레임에도 주입되므로 모든 `@JavascriptInterface` 메서드는 첫 인자 `String t` + `if (!ok(t)) return …;`.
    토큰은 Java 가 index.html 에만 심고(`window.__bt`), app.js 는 시작할 때 `BT`·`AND` 로 잡아 두고 `AND.x(BT, …)` 로만 부른다. 테스트 스텁도 같은 계약(`'TKN'`).
  - **저장 주인(v2.23)**: 설정 변경 재생성·"종료" 뒤 다시 열기 때 안 없어진 옛 WebView 가 useTick 1분 저장으로 옛 S 를 써서 손 수정·합치기가 사라졌다(사용자 보고).
    Java: onDestroy 에서 `web.destroy()`, 저장·삭제는 마지막으로 index.html 을 받아 간 페이지(`sLive`)만. JS: `vocab3.owner` 에 페이지 SID — 더 나중 페이지가 있으면
    `bridge.saveRaw` 가 거부(`stale()`), 다시 보이면 reload. **새 저장은 반드시 bridge.save/saveRaw 로만**(AND.save 직접 호출 금지). 켤 때 상태 한 벌 `vocab3.bak.start`
    (v2.24: Java 가 no_backup/bak-start.json 파일로 — 자동 백업 25MB 에 안 들어가게. 브라우저는 localStorage, 한도에 걸리면 한 벌을 버림. 설정 → 데이터 → "켤 때 상태로"). configChanges 는 density·fontScale 등까지 넓힘. 테스트 `tools/test_stale.js`.
  - **v2.34 음성 인식(회화)**: 들은 말을 안 버린다 — 진짜 오류(인터넷 등)도 `onSttError(code, kept)` 로 들은 데까지 넘김, 앱 내림('cancel')도 입력창에 남김,
    ■ 직후 꼬리 단어는 `SttText.merge`(새 파일, 확정 결과의 끝 단어 자리 뒤에서만 부분 결과 꼬리를 붙임 · `java -ea -cp build/classes kr.hyunuk.vocab3.SttText` 자체 검사),
    침묵 한도는 시간(`sttHeard` 20초, `sttTick` 2초마다), 준비 신호 'ready' → 진동 + "준비 중… 진동이 오면 말하세요", EXTRA_MASK_OFFENSIVE_WORDS false.
    API 33+ 이어 듣기(EXTRA_SEGMENTED_SESSION + MINIMUM_LENGTH 120000 int) → onSegmentResults/onEndOfSegmentedSession, 거부하면 `sttNoSeg`(static)로 예전 구간 방식.
    ERROR_SERVER_DISCONNECTED(11)는 언제 와도 stt 를 버리고 다음에 새로. `sttStopNow` = 0.8초 뒤 stopListening + 3.3초 안전장치. 폴드 확인: `adb logcat -s vocab3stt`(segment/end-seg/plain/seg refused).
    JS: 인식한 영어는 `STT_HEARD` → talk 기록에 `spoken` → Gemini 에 `[spoken] ` 접두 + 시스템 한 줄(인식 오류를 fix/note 에 넣지 말 것, 한국식 발음 실수면 발음 팁),
    리포트 transcript 도 `(spoken)`. 마침표·대소문자만 다른 fix 는 숨김. renderChat 이 입력창을 새로 그리면 STT_HEARD 초기화. 테스트 `tools/test_stt.js` 끝.
  - **v2.34 목소리(TTS)**: `MainActivity.newTts` 가 Google 엔진(com.google.android.tts)을 먼저(없으면 폰 기본), `findVoice`/`useEn`(영어는 setVoice — setLanguage 는 고른 목소리를 풂),
    엔진·목소리는 이 폰 prefs `tts.engine`/`tts.voice`(기기마다 이름이 달라 S 에 안 둠), 기기 안 목소리만(네트워크 목소리는 늦고 문장이 밖으로 나감 — 개인정보처리방침 그대로).
    `makeTts`(세대 번호 — 연결 중 shutdown 이 안 먹는 API 31+), 준비 전 읽기 `ttsPend`(ttsStop 이 버림). 브릿지 ttsVoices/ttsSetVoice/ttsSetEngine/ttsOpen,
    설정 → 발음 속도 아래 "음성 엔진"·"영어 목소리"(창에서 누르면 바꾸고 들려줌, 받기 필요 → 그 엔진의 받기 화면). ReviewService 도 같은 엔진·목소리 + setWillPauseWhenDucked(내비 안내에 멈춤). 테스트 `tools/test_voice.js`.
    다음 후보(사용자 확인 필요): Gemini 로 받아 적기(녹음 → Gemini, 선택)·AI 목소리(Gemini TTS, 선택) — 둘 다 소리/문장이 Google 로 가서 개인정보처리방침을 고쳐야 함.
  - **v2.35 다이얼로그(사용자 요청)**: 홈 빠른 버튼 4개(회화·다이얼로그·유튜브·듣기, 같은 크기). 화면 `dlg`(유튜브 목록 모양 + 맨 위 "내 정보" `S.settings.profile`·`profileG` 내 목소리 남/여)
    → "+ 추가" 창에 상황을 글 또는 🎤(한국어 STT — `DSTT` 가 있으면 onStt* 콜백을 창으로 돌림) + 길이(짧게 6·보통 10·길게 16줄) → `dlgMake`(Gemini, A=나·B=상대, 번갈아, 내 정보 반영)
    → `S.dlg`[{id,title,sit,b,lv,len,lines:[{s,e,k}],date,addedAt,plays}] (만드는 중·실패 `DJOB`, 저장 안 함). 화면 `dlgv`: A 왼쪽·B 오른쪽 말풍선, ▶ = 끝까지 번갈아 읽기(`DP`),
    줄 한 번 톡 = 읽기(재생 중이면 거기서부터) · 두 번 톡 = 한글, 칩 한글·내 대사 가리기(내 차례에 말해 볼 시간 → 보여 주며 읽기)·반복(`S.settings.dlgKo/dlgHide/dlgLoop`).
    목소리: Java `speakAs(t,text,rate,voice,pitch,uid)` + UtteranceProgressListener → `window.onSpoke(uid)`(끝 신호가 없어도 글자 길이로 넘어감), `dlgVoices` 가 Google 목소리 이름 세 글자(`VOICE_G`)로 남/여를 고르고
    모르면 기본 목소리 + 음높이(남 0.78·여 1.12). sayNow 는 음높이 1 로 되돌림. 화면을 떠나거나 앱이 내려가면 멈춤. 내 정보는 회화 연습 시스템 프롬프트에도(About the learner). 테스트 `tools/test_dlg.js`.
    다음 후보(사용자 확인 필요): 대화 줄을 문장 공부에 담기, 화면 꺼도 듣기(ReviewService), 목소리 직접 고르기.
  - **v2.36 상황 수정(사용자 요청)**: 대화 화면 상황 칸의 "수정" 칩 · 메뉴 "상황 수정해서 다시 만들기"(`dlg-edit`) → 추가 창과 같은 창(`dlgAddSheet`)이 `DED`({id,sit,len})로 열림
    (`dlgIn()` = DED || DADD — 추가 창의 쓰던 글과 안 섞임, `closeSheet` 가 DED 를 버림) → 글·🎤(있던 글 뒤에 덧붙음)로 고치고 "다시 만들기" → `dlgMake(r, q)`:
    새 대화가 왔을 때만 `r.sit`/`r.len` 을 바꾼다 — 실패하면 있던 상황·대화 그대로, 적은 글은 `DJOB[id].q` 에 남아 수정 창을 다시 열 때 채워짐(대화가 아직 없는 기록은 바로 바꿈).
    키가 없어 못 만들 때도 적은 글을 q 에 남기고, q 없는 다시 만들기("같은 상황으로")가 실패해도 앞의 q 는 그대로(`prev`). 만드는 중엔 상황 칸이 새 상황을 보여 주고 수정은 막음.
    `dlg-profile` 은 창이 열려 있을 때만 #dlgSit 을 읽는다(닫힌 창에 남은 옛 글이 되살아났음), 추가·수정 창에서 내 정보를 저장하면 뒤 화면도 새로 그림(`dlgRefresh`). 테스트 `tools/test_dlg.js` 의 "상황 수정".
    다음 후보(사용자 확인 필요): 있던 대화를 Gemini 에 같이 보내 맞는 줄은 살리고 고치기(지금은 고친 상황으로 통째로 새로 만듦).
- `src/kr/hyunuk/vocab3/ReviewService.java` — 듣기 복습 포그라운드 서비스(알림 제어).
- `src/kr/hyunuk/vocab3/Offline.java` (v2.14) — 유튜브 영상 받기(NewPipeExtractor, 360p 합쳐진 MP4 → 없으면 M4A, 10MB Range 청크),
  `getNoBackupFilesDir()/videos/<vid>.mp4|m4a|env`(자동 백업 25MB 한도에 안 걸리게), `/media/<vid>` Range 서빙(WebView 가 Range 를 한 번 더 적용하는 걸 보정),
  파형 추출(MediaExtractor+MediaCodec → 20ms 마다 dBFS+100 한 바이트). 브릿지 ytDownload/ytDownloadCancel/mediaList/mediaDelete/mediaEnv,
  JS 콜백 onYtDl(vid, st, a, b)·onMediaEnv(vid). 안드로이드 13(API 33) 이상에서만(추출기가 API 33 메서드를 씀, desugaring 안 함).
  **유튜브가 바뀌어 추출이 깨지면** `tools/setup-sdk.ps1`·`.sh` 의 NewPipeExtractor 버전·URL·SHA-256 을 둘 다 올리고 `/ship` (2~4개월마다 깨지는 편, 360p 는 장애 때도 대개 됨).
- `assets/index.html · style.css · app.js` — UI/로직 전부. `app.js` 는 **ES5 IIFE** (프레임워크 없음, 화살표함수·let/const·템플릿문자열 안 씀).
  - 화면: `RENDER.<view>` 함수 + `go(view, params)` / `goTab()` / `back()` 스택. 클릭은 `data-action="…"` → `ACTIONS` 맵 하나로 처리.
  - 상태 `S` = SharedPreferences 키 `vocab3.state.v1` 의 JSON 한 덩어리. 새 필드는 `defaultSettings()/defaultTalk()/mkWord()` 에 기본값 + `migrate()` 에 옛 데이터 보정.
  - 단어: `{id,w,p,m,e,k,t,stage(0대기·1·2·3·4졸업),star,…}`. `esc()` 로 HTML 이스케이프 필수.
  - AI(v2.37, 사용자 요청 — Gemini → OpenRouter): `aiChat({system, msgs|user, temperature, schema, name}, what, timeoutMs)` 공용 헬퍼 → POST `https://openrouter.ai/api/v1/chat/completions`
    (Bearer 키, `response_format` json_schema strict — 스키마는 `jObj/jArr/jS` 로(모든 필드 required·additionalProperties false, 최상위는 객체여야 해서 aiFillWords 는 `{items:[…]}`),
    `reasoning {effort:'minimal', exclude:true}` — 400 이면 빼고 한 번 더 + `AI.noReason` 기억, 502/503 빠른 실패 한 번 더, 200 인데 본문 error 면 그 코드로, `AI.last` 기록). 답은 `aiText`/`parseAiJson`(choices[0].message.content).
    기본 모델 `AI_DEFAULT_MODEL = 'google/gemini-3.1-flash-lite'`(한·영 품질·속도·값 — $0.25/$1.50 per 1M, 2026-10 선정), 설정의 "목록" = GET /models(키 없이, 글 입출력 + structured_outputs 만, google/ 먼저).
    **유튜브 받아쓰기만 Gemini 직접**(`gemGenerate`, `GEM_MODEL` 별칭 gemini-flash-lite-latest, 키 `AI.gkey` — 없으면 status -2 "Gemini 키를 넣어 주세요") — fps·thinkingLevel·mediaResolution·소리 창(aiClip)을 그대로 쓰려고(사용자 결정).
    키 `vocab3.ai.v1` = {key(OpenRouter sk-or-…), model, gkey, or:1, noReason?, last} — `or` 가 없으면(v2.36 이전) 옛 key 를 gkey 로 옮기고 key 비움. **코드·저장소·백업·동기화에 절대 안 들어감.**
    Java `http()` 는 URL 로 헤더를 고른다: openrouter.ai → Authorization Bearer + HTTP-Referer/X-Title, generativelanguage → x-goog-api-key, 그 밖엔 키 안 보냄(브라우저 fetch 도 같은 규칙).
    테스트 스텁: OpenRouter = `{choices:[{message:{content}}]}`(test_ai·talk·talk_wait·stt·v2·dlg·skill), 유튜브 = 예전 `candidates` 그대로. 키는 `{ key: 'TEST-KEY', gkey: 'TEST-KEY', or: 1 }`.
  - **v2.38 Gemini 먼저(사용자 요청 "무료 제미나이 키 먼저 쓰고 안 되면 오픈라우터")**: `aiChat` = `AI.gkey` 가 있으면 `gemChat`(같은 opt 를 generateContent 로 — `gemSchema` 가 jObj 를 대문자 type·additionalProperties 없이·propertyOrdering,
    thinkingBudget 0, 답은 OpenRouter 모양 `{choices:[{message:{content}}]}` 으로 바꿔 돌려줌) → 200 이 아니거나 빈 답이고 `AI.key` 가 있으면 `orChat`(v2.37 의 aiChat 그대로). 키가 하나뿐이면 그쪽만, 둘 다 실패하면 OpenRouter 오류를 보여 줌.
    "키 있나"는 `aiHas()`(gkey || key) — 기능 분기에 `AI.key` 를 직접 쓰지 말 것. 설정은 Gemini 키 칸이 위(키 없어서 온 길은 #ai-gkey 에 포커스), "모델"은 OpenRouter 로 갈 때만 쓰임. Gemini 만 쓰다 429 면 OpenRouter 키 안내(`res.chat`).
    한도가 찬 날에도 매번 Gemini 를 한 번 두드린다(바로 거절) — 거슬리면 429 뒤 건너뛰기. 테스트 `tools/test_gemfirst.js`; OpenRouter 길을 보는 테스트(talk·stt·talk_wait·v2·dlg)는 gkey 없이.
  - v2.37 키 저장: Java 가 `vocab3.ai.v1` 을 prefs 대신 `no_backup/ai.json` 에 둔다(`isKey`/`keyFile` — prefs 는 안드로이드 자동 백업·폰 옮기기에 따라가서 "키는 백업에 안 들어간다"가 거짓이었음). 옛 prefs 값은 처음 읽을 때 옮기고 지움 → 새 폰에선 키를 다시 넣어야 함.
    모델 목록은 `:batch`(비동기 전용) 제외. 유튜브에서 "키 필요"로 설정에 오면(`params.gem`) Gemini 키 칸에 포커스.
  - **v2.37 종합 회화 실력(사용자 요청)**: 통계 탭 #skillCard — 날짜별 꺾은선 하나(30·90일·전체 `S.settings.skillRange`, 70·85 눈금, 추정 구간 점선, 톡 = 그날 점수·영역 값 `skillSel`, "점수 설명" 창 `skillHelp`).
    이력 `S.hist['YYYY-MM-DD'] = {wy,wn,se,sh,kw,tk:{n,u,f,sc,ns,g,w,x},e?}`(설명 = app.js 의 `histDay` 위 주석): judge/undo → wy/wn, sentJudge/sentUndo(undo 기록에 ez·day) → se/sh,
    finishTalk → tk(리포트 교정에 `type` grammar/word/natural → 기록엔 `ty`), save()/saveNow() 의 `histKw` → 그날 kw(단계 가중 0·0·.4·.7·1 + 지운 졸업 `S.kwGone`).
    migrate: 모양 검사 + `histEst` 가 없으면 `histBackfill`(talkLog 30개·studyDays 로 추정, e:1). 산식 `skillAt`(주석 = 정의: 회화 .40·문장 .35·어휘 .25, 최근 30일, 없는 영역은 빼고 다시 나눔, 합 .5 미만이면 점수 없음) — 바꾸면 skillHelp 문구도. 테스트 `tools/test_skill.js`.
    다음 후보(사용자 확인 필요): 영역별 보조 선 토글, 홈에 점수 한 줄.
  - 회화: `TALK`(진행 중 대화), `talkTurn()`(JSON 스키마 reply/ko/fix/note/used/say), `renderChat()`, STT(`sttStart('en'|'ko')`, 한국어는 `koTranslate()` 로 번역), 리포트 `S.talkLog`.
  - 학습 완료 연출 `celebrate()`(컨페티 canvas·카운트업·WebAudio 효과음), 단어 추가 `aiFillWords()`(8개 배치).
  - 영어 문장 공부(v2.12) `SENT` · 화면 `sent`: 졸업(stage 4) + 예문 e + 해석 k 가 있는 단어만. 한글 → 탭하면 영어 공개·읽기 → ▲ 쉬움 / ▼ 어려움.
    가중치 `w.sw`(1~20, 없으면 3; 어려움 +2 · 쉬움 −1), 누적 `se`/`sh`, 마지막 `sa`. `sentPick` 은 가중치 비례 무작위 + 최근 3문장 제외. 테스트 `tools/test_sent.js`.
    v2.17: 유튜브 문장을 꾹 눌러 담은 `S.sentBox`({id,e,k,vid,title,s,at}+가중치)도 풀에 들어간다 — `sentItem(id)` 로 단어/담은 문장을 찾는다, 카드에 📺 출처·빼기.
  - 사용 기록(v2.13) `S.usage['YYYY-MM-DD'] = {t, f:{study,sent,talk,yt,audio,etc: ms}, c:{sent,yt,talk}}`: `useTick()` 이 render()·onAppPause/Resume·15초 틱마다
    지금 화면의 기능으로 시간을 쌓는다(한 번에 최대 1분, 앱이 내려가면 안 셈, 백그라운드 듣기 복습 제외). `useCount()` 로 횟수. 통계 `useHTML()`. 테스트 `tools/test_usage.js`(Playwright clock).
  - 유튜브 쉐도잉 `S.yt`(v2.2~): 링크 → oEmbed(제목) + Gemini `fileData.fileUri`(첫 요청은 영상 통째, 이어 받기는 v2.21 부터 `videoMetadata.startOffset` 으로 뒷부분만 — 구간 기준 시간이 오면 앱이 더함, 400 이면 통째로) → 문장 `{s,t(끝),e,k,x:[익힐 표현]}` — 시간은 Gemini 에게 영상 표기 MM:SS.d 로 받아 `ytSec()` 로 초 환산(초로 달라고 하면 1분 넘어서 틀림, v2.5; `r.tv=2`)
    (한 문장은 끝까지 한 항목, 화면 자막 줄바꿈 무시). `yt` 목록 · `ytv` 영상 화면(YouTube IFrame API 는 이 화면에서만 로드).
    플레이어(#ytBox)는 목록(#ytList) 맨 위에 sticky 로 제자리, 목록을 올리면 불투명한 #ytBody 가 그 위를 덮는다 (v2.4, 사용자 요청 —
    v2.3 의 따라다니는 작은 창은 거슬린다고 뺐다). 버튼은 오른쪽 아래 #ytFab (z-index 19, 어두운 막 20 아래).
    유튜브 정책과의 관계: 덮인 채 문장을 누르면 가려진 플레이어로 재생된다(정책상 금지 항목) — 사용자가 알고 고른 방식. 떠나거나 앱이 내려가면 멈춤·다운로드 금지는 지킨다.
    v2.11: 플레이어(iframe)를 칸보다 위아래 `--ytcut`(64px)씩 크게 두고 칸(.yt-player, overflow hidden)이 잘라 멈출 때 뜨는 제목줄·공유·"동영상 더보기"(+로고)를 숨긴다 —
    16:9 영상은 칸에 딱 맞게 다 보임. 이것도 정책 위반(플레이어 일부 가림)을 사용자가 알고 고른 것 — 스토어에 올릴 땐 `--ytcut: 0`.
  - 재생 정밀도(v2.7): 끝나기 0.45초 전부터 requestAnimationFrame 로 확인해 멈춤(실측 오차 13~24ms, `YT_LEAD` 보정 손잡이), 끝 여유 +0.1초.
    유튜브 받아쓰기는 항상 `AI_DEFAULT_MODEL`(Flash-Lite — 다른 모델은 시간이 크게 밀림), 스키마 propertyOrdering s,e,t,k,x. 플레이어 controls 0.
    v2.9 정밀도: `thinkingConfig {thinkingLevel:'low'}`(aiGenerate 는 부르는 쪽 생각 설정을 thinkingBudget 0 으로 덮지 않고, 400+think 면 빼고 한 번 더)
    + `videoMetadata {fps:2}`(입력 토큰 약 1.7배 → 429·400 이면 fps 없이 한 번 더). 제한 시간 600초(JS `YT_AI_MS`·Java setReadTimeout). 새 정리는 `r.tv=3`, 그 전 영상엔 "다시 정리하기" 안내.
    새 결과는 `ytMergeBroken`(v2.16: . ? ! 로 안 끝나면 다음 것과, 20초·50단어 한도 — 화면에 박힌 자막 줄 단위로 쪼갠 결과를 되붙임, 예전 정리는 migrate 에서 `r.mb` 로 한 번) →
    `ytMergeShort` 로 3단어 이하 문장을 시간 간격이 짧은 이웃에 합친다. 테스트 `tools/test_yt_merge.js`.
    v2.8 의 "소리로 문장 끝 맞추기"(Visualizer 음량 VAD) 실험은 v2.9 에서 뺐다 — 사용자 결정, 다시 넣지 말 것.
    남은 오차는 Gemini 시간 자체(fps 2 = 0.5초 간격, fps 없이 다시 보낸 영상은 1초 간격; 1초 간격일 때 평균 1~2초 틀렸음).
  - 손 보정(v2.11, 사용자 요청 — 가로 화면만): v2.22 부터 위 막대 시계 버튼(`.yt-edb`, 수정 중 "완료") → 화면 아래 도크 `#ytSide`(가로만, 102px, `ytSideRender`/`ytEditHTML`/`ytAdj`):
    띠 canvas `#ytWave`(받은 영상 파형 `YT_ENV` · [ ] 손잡이 끌기 = `ytAdj(k,'at',v)` · 빈 곳 톡 = 거기서 재생, `ytWaveDraw`/`ytWaveBind`/`ytWin`) + [시작|끝] `YTV.ek` + ± 한 벌 + 지금 + 문장 듣기.
    누른 문장(`YTV.act`, 안 골랐으면 켤 때 지금 문장)의 시작·끝을 ±0.1·0.5초·"지금"(영상 위치)·끌기로.
    고친 문장은 `ms`/`me` 표시(ytClean 이 보존) → `ytRange()` 가 앞 여유(−0.3)·끝 여유(+0.1)·다음 문장 시작에서 자르기를 빼고 그 자리 그대로. 폰 가로에선 수정 중 `--ytw` 를 줄여 패널 자리(160px).
    "다시 정리하기"는 고친 시간도 덮어쓴다(확인 창에 안내). 문장 꾹 누르기(550ms) = 영어 문장 복사(`bridge.copy`), 떼며 생기는 click 은 버림. 테스트 `tools/test_yt_edit.js`.
  - 가로 화면(v2.6): 영상 화면에서만 회전 허용(`bridge.setRotate` → `setRequestedOrientation(USER|PORTRAIT)`, render() 에서 전환), 가로면 CSS 로 왼쪽 영상·오른쪽 스크립트.
  - `#app`·`#view-ytv` 는 `overflow: clip` — hidden 이면 scrollIntoView 가 틀을 밀어 숨긴 시트가 올라온다.
  - 오프라인(v2.14, 사용자 요청): 링크 추가 때 자동으로 받고(한 번에 하나, `YTDL` 줄), 다 받으면 `r.off={kind,size}` → 영상 화면은 유튜브 iframe 대신
    앱 `<video>`(YT 플레이어와 같은 인터페이스의 어댑터, `local: true`)로 재생 — 유튜브 화면 요소 없음·오프라인. 시작 때 mediaList 로 기록과 실제 파일을 맞춘다.
    파형으로 경계 맞춤 `ytSnapCalc` → 문장 `vs`/`ve`(ytClean 보존), ytRange 는 ms/me(손 수정) > vs/ve > AI 시간 순. 테스트 `tools/test_offline.js`(가짜 Android + WAV).
  - v2.19: 영상 길이 `r.dur`(ytTick 이 플레이어에서) — 안 잘렸어도(STOP) 마지막 문장이 영상 끝보다 1분 넘게 앞이면 이어 받기, 예전 기록은
    "이어서 정리하기"(`ytContinue`, 뒷부분만 붙임, `YTJOB.more`). 다시 정리가 일부만 받으면 완성본 유지. 이어 받기 겹침은 앞 문장 시작·같은 문장으로 거름,
    앞으로 못 나가면 멈춤, 요청에 마지막 문장 인용. 선택창 "📖 단어 뜻 보기"(`YTV.wpick`, 한 번 톡 — TalkBack).
  - v2.23 긴 영상: 유튜브 링크의 startOffset 은 서버가 소리를 안 잘라(2026-08~, 포럼 보고) 뺐다 — 받은 영상(r.off, 안드로이드)은 소리를 10분 창으로 보낸다:
    Java `Offline.adts(path,a,b)`(AAC 샘플에 ADTS 머리, 다시 인코딩 없음) + 브릿지 `aiClip`(body 의 "@CLIP@" 자리에 base64 를 흘려 씀, -416 파일 끝 · -1 못 읽음 → 링크로).
    `ytBody(q)` 창이면 inlineData audio/aac + 창 기준 시간 부탁 → 앱이 +a (창이 10분 안쪽이면 부탁대로 봄). 이어 받기·20분 넘는 받은 영상 정리는 창으로, 창마다 `cont.onPart` 로 붙이고 저장.
    `ytAsk(r,job,q,n)`: 빨리 실패한 5xx·연결 끊김만 5·15초 뒤 다시(`YT_QUICK`), 429 는 retryDelay(없으면 30초) 한 번 기다림, 15분 무진전 마감(`job.dl`), 취소 `yt-stop`(YTJOB 교체 → 늦은 답 버림).
    진행 `#ytJobT`(0초부터 m:ss + 지금 하는 일, 1초 틱), `j.moreErr` ⚠ 배너 + 다시 이어서. 정리 중엔 `bridge.keepOn` 으로 화면 켜 둠(꺼지면 요청이 끊겼다). 테스트 `tools/test_yt_win.js`.
    v2.24 리뷰 수정: adts 는 SEEK_TO_PREVIOUS_SYNC(조각 m4a 에서 CLOSEST 가 다음 조각으로 뜀), 창 기준/영상 기준은 증거 수(a−5 앞 vs 600 넘음),
    seen 은 앞 라운드·있던 문장만(한 답 안 되풀이는 둠), 마지막 창이 끝보다 1분 넘게 앞에서 멈추면 한 창 더(3번), 고정 길이 스트리밍은 소리 요청만, 창 제한 10분.
    디자인: 사용자 "너무 네모네" → 버튼 알약·카드 22px·아이콘 연한 원 안 굵은 선(style.css 끝 v2.23 블록).
  - v2.21: 끝에 영어 말이 없다고 확인되면 `r.tail`(=그때 마지막 끝) → `ytTailDone` 이면 "이어서 정리하기" 안내·링크 숨김. 일찍 멈춤 이어 받기는 3번까지.
    다시 정리는 새 결과가 있던 것보다 덜 갔을 때만 버림. status 0 재시도는 걸린 시간으로(10분 초과만 뺌). 진행 표시 `#ytJobT`("N분째", ytTick 이 갱신).
    받은 영상 좌우 1/3 두 번 톡(400ms, `YTV.vtap`) = 앞·뒤 문장. 회색 ▶ 는 `WebChromeClient.getDefaultVideoPoster()` 투명 1x1.
  - v2.18: 단어 한 번 톡 = 문장 다시 재생, 두 번 톡(400ms, `YTV.tap`) = 뜻. 정리 `ytTranscribe`: 답이 잘리면(MAX_TOKENS·못 읽는 JSON → `ytSalvage`)
    마지막 문장 끝부터 "Continue … after MM:SS.d" 로 이어 받기(최대 20번), 0·5xx 는 `YT_RETRY` 간격으로 두 번 더, 못 읽은 답도 두 번 더. 테스트 `tools/test_yt_long.js`.
  - v2.17: 문장 꾹 누르기 = 선택창 `ytRowMenu`(문장 공부에 넣기·복사·앞/뒤와 합치기 `ytMergeAt`→`ytJoin`·쪼개기 `YTV.split`→단어 누름 `ytSplitAt`),
    합치기·쪼개기 뒤 `ytEdited()` 가 번호 바뀐 상태(act/cur/card/ko/split/stopAt)를 정리하고 한 번 되돌리기(`YTV.undo`). 테스트 `tools/test_yt_menu.js`.
  - v2.15: 받은 영상은 #ytBox 탭(`yt-tap`) = 멈춤/이어 재생(stopAt 유지). 📌 `S.settings.ytPin` → `#view-ytv.yt-pinned`: 플레이어를 목록 위(z-index 2) +
    고정 중(세로)엔 영상을 화면 폭 16:9(max-height 해제 — 45vh 가 폭을 줄이면 옆 틈으로 가린 문장이 눌렸다) + `.yt-list` scroll-padding-top 56.25vw — v2.4 의 "목록이 영상을 덮는" 동작을 끌 수 있게(사용자 요청, 기본 꺼짐). 가로에선 버튼 숨김.
  - 단어장(v2.25): 정렬 `S.settings.listSort`(base · wrong 많이 틀린 순 · wrongAsc · rand — 랜덤 열쇠 `listState.rnd` 는 누를 때만 새로), 졸업 탭에 담은 문장(`{sent: x}` 항목, `openSentBox`),
    오른쪽 `listSide`(단계 · ✗틀림 ✓맞음 · ▼어려움 ▲쉬움 · 마지막), 예문 `list-ex` 한 번 톡 = 읽기 · 두 번 톡(400ms) = 가린 한글(`.it-k.hid`) 보이기/가리기. 테스트 `tools/test_list.js`.
    v2.36(사용자 요청): 단어 줄(`list-word`) 한 번 톡 = 단어 → 예문 이어 읽기(QUEUE_ADD), 상세 창(`openWord`)은 꾹 누르기(550ms) — 유튜브 문장의 꾹 누르기 블록(`find`)을 넓혀 `#listBody .item` 도 받는다,
    담은 문장 줄(`list-sent-say`)도 톡 = 읽기 · 꾹 = `openSentBox`. 통계의 "자주 틀린 단어"(`open`)는 그대로 톡 = 창.
  - v2.30 톡 규칙(사용자 요청 — 앱 전체 같게): 한 번 톡 = 영어 읽기/재생 · 두 번 톡(400ms) = 한글 보이기/가리기. 학습 카드 `tapReveal`(단어 `data-say` 톡 = 읽기,
    뜻 칸은 예외로 한 번 톡 = 뜻 보이기/가리기(v2.31 사용자 요청), 예문 가려져 있으면 한 번 = 영어+읽기·보이면 한 번 = 다시 읽기·두 번 = 해석), 카드의 스피커 버튼은 없앰.
    유튜브 단어 한 번 톡 = 그 단어부터 재생(`ytWordTime`: 말소리 구간을 글자 수 비율로 나눠 짐작 − 0.15초, 받은 영상은 ±0.3초 안 파형 가장 조용한 틈으로; 첫 단어면 문장 처음).
    문장 공부 새 문장 섞기: `SENT_FRESH`(3)장마다 한 번은 처음 보는 문장(sa 없음) 또는 유튜브 제안(`sentSug`, 안 담은 4~30단어 문장, 판정하면 sentBox 에 담김·되돌리면 빠짐). 테스트 `tools/test_cardtap.js`.
    v2.33 문장 공부 옆으로 넘기기(사용자 요청, 학습 카드처럼): `sentBind` 축 고정 — 왼쪽 = 다음(판정 없이, `SENT.fwd` 먼저 → 없으면 sentNext) · 오른쪽 = 이전(`SENT.back`, `sentGo`/`sentPrune`).
    판정한 문장도 back 에 · 넘겨 돌아온 판정한 문장을 다시 고르면 바꾸기(`SENT.done` → 그 undo 기록을 풀고 다시, 두 번 안 셈) · 넘겨서 온 문장 판정도 recent 에(바로 재등장 방지) ·
    제안은 `SENT.sugs` 에 모아 되돌아와도 보임, 담으면 back 의 같은 제안 id 도 담은 id 로 · 되돌리기는 이전·지금·다음 길에서 되돌린 문장 앞까지를 back 으로. 테스트 `tools/test_sent.js` 끝.
  - Google 드라이브 연동(v2.28): 로그인 없이 SAF — Java `syncLink`(ACTION_CREATE_DOCUMENT)·`syncOpen`(ACTION_OPEN_DOCUMENT) → takePersistableUriPermission,
    prefs `sync.uri`(권한이 없어지면 syncInfo 가 지움 — 자동 백업으로 새 폰에 따라온 주소), `syncWrite`(단일 스레드, sLive 가드). JS `syncNow`: 앱을 내릴 때 + 5분마다,
    사용 시간(S.usage)만 바뀐 건 안 씀, 쓰는 중 편집은 끝난 뒤 이어 씀, 실패하면 5분 뒤 다시. 두 폰 번갈아 쓰면 나중 저장이 이김. 테스트 `tools/test_sync.js`.
    **v2.29 (데이터 손실 수정)**: 불러오기(또는 내용 있는 파일로 연동하기)는 Java 가 `sync.pending` 에만 두고, 확인 창에서 "덮어쓰기"를 골라야 `syncCommit` 으로 연동 —
    그 전엔 앱을 내려도 새 폰의 빈 기록이 드라이브를 덮지 않는다(에뮬레이터 재현). 앱이 죽으면 onCreate 가 pending 을 푼다. "병합"은 뺐다(기본 단어 id 가 겹쳐 드라이브 진도를 버렸음).
  - 앱 자체 업데이트(v2.27, GitHub APK 만): 시작·onAppResume 에서 `updCheck`(30분에 한 번, `S.settings.updAt`) → api.github.com releases/latest →
    `verNum`(X.Y 숫자) 비교 · 이 저장소 releases/download/ 의 .apk 만 → 묻기("나중에" = 그 버전 하루 안 물음 `updLater`) → Java `updateInstall`(주소 접두 검사, cache/update.apk 받기,
    `onUpdate(progress|perm|installing|fail)`) → PackageInstaller 세션 + PendingIntent(onNewIntent 에서 확인 화면). "이 출처 허용"이 없으면 설정을 열고 onResume 에서 이어서.
    Play 설치(installer com.android.vending)면 확인 안 함, build.sh 는 AAB 매니페스트에서 REQUEST_INSTALL_PACKAGES 를 뺀다. 테스트 `tools/test_update.js`.
  - 넓은 화면(v2.26, `min-width: 600px` — 폴드 안쪽·가로): 아래 창(#sheet)은 오른쪽 아래 380px 판(#ytFab 과 같은 14px 여백, 막 .22, 확인 창 땐 .45),
    학습 카드는 최대 820px. `.card > *` flex-shrink 0 — 넘치면 칸이 눌리지 않고 카드가 스크롤. 유튜브 문장·한글 줄 `ytSentTap`: 한 번 톡 = 재생, 두 번 톡 = 한글 보이기/가리기.
  - **기능 안내(v2.32, 사용자 요청)**: 새로 설치하면 화면마다 처음 들어갈 때 한 번 코치마크 — `TOURS[화면] = {need?, steps:[{sel, t, b, opt?}]}`, `tourMaybe`(render 뒤 450ms ·
    closeModal/closeSheet·renderChat·ytRenderBody·RENDER.list/edit·renderAudio 끝에서도 — need 가 나중에 채워지는 화면), `tourStep`/`tourPlace`(구멍 = 큰 box-shadow + 2px 테마색 테, 말풍선 아래→위→옆(가로)→겹침,
    탭 막대 위까지, 250ms 마다 다시 맞춤, 회전하면 가로/세로 전용 opt 단계를 다시 고름), `tourEnd(seen)`(#app 자식 inert, 빈 막 0.4초 — 두 번 톡 뚫림 방지, 스크롤 제자리).
    본 화면 `S.settings.tour[화면]=1`. **기존 사용자 판별**: migrate 가 기본값 채우기 전에 settings.tour 가 없으면 지금 TOURS 전부 본 것으로 → tour 는 defaultSettings 에 넣지 말 것
    (새 화면 안내를 추가하면 기존 사용자에게도 그 화면만 뜬다). 안 띄우는 때: 확인 창·아래 창·말하는 중(STT/KO)·손가락이 눌린 중·키 넣으러 온 길(params.scroll)·입력 중·stale.
    뒤로 = 닫고 본 것으로, ask/openSheet = 접고 다음에. 설정 → 사용법 → "기능 안내 다시 보기"(tour-reset → 홈). 전체 초기화는 안내 기록 유지. #toast z-index 24(안내 25 아래).
    Playwright(navigator.webdriver)에선 `window.__tourTest` 일 때만 — 테스트 `tools/test_tour.js`(화면마다 걷기·스크린샷 build/shots/tour/). 결과 화면(summary)은 축하 연출을 가려서 안내 없음.
    안내가 생기면서 화면 속 사용법 문구(홈 팁 카드·학습 카드 아래 제스처 줄·유튜브 .yt-hint·설정 사용법 카드 등)는 뺐다(사용자 요청) — 새 설명은 문구 대신 TOURS 에.
- `assets/words.js` — 기본 단어 200개 `[단어, 품사, 뜻, 예문, 해석, 테마]`.
- `assets/shadow_data.js` — v2.42 발표 쉐도잉 문장 `window.SHADOW_SETS`. 직접 고치지 말고 `tools/shadow/*.tsv` 를 고친 뒤 `python3 tools/make_shadow.py`. 문장 id = 녹음번호 + 영어 해시(외움 표시 유지). 기록은 `S.shadow` (`shClean` 으로 모양 검사).
- `tools/test_*.js`, `tools/shots.js` — Playwright UI 테스트 (Gemini·음성인식은 stub). 스크린샷 `build/shots/`.
- `docs/` — GitHub Pages 랜딩페이지 https://seobuk.github.io/vocab3/ (main 브랜치 /docs, 빌드 없음: index.html · style.css · main.js(GSAP ScrollTrigger·Pretendard·Phosphor 는 jsDelivr) · assets/),
  **개인정보처리방침 원본 = `docs/privacy.html`** (권한·외부 전송이 바뀌면 여기를 갱신 — store/privacy_policy.html 은 이 주소로 넘기기만 함). 기능이 크게 바뀌면 랜딩 문구·스크린샷(docs/assets/shots)도.
  `docs/screenshots/` 는 README 용. `store/` — Play 등록 문구.

## 디자인 (v2.22 — Taste Skill · Anthropic frontend-design · UI/UX Pro Max · Vercel Web Interface Guidelines 리뷰)
- 강조색은 테마 `--primary` 하나: 그라데이션·색 번짐 그림자·Tailwind 고정색(파랑·초록·빨강) 쓰지 않는다. 연한 판(`--primary-soft`) 위 글자는 `--primary-ink`(테마 `ink`, 대비 4.5:1+).
- 그림자: `--shadow` = 1px 선, 떠 있는 것(학습 카드·단어 카드·FAB)만 `--shadow-float`. 아이콘은 이모지 대신 선 SVG(stroke 2, `SVG_O`). 굵기 700 까지(800 은 드물게).
- 한국어 `word-break: keep-all` (body). 토스트는 줄바꿈 허용·테마 색·`aria-live`, 길이에 따라 1.5~5초. `prefers-reduced-motion` 이면 움직임·컨페티 끔.
- 다음 후보(사용자 확인 필요): 세로 화면 시간 수정, 영어 세리프 글꼴, 남은 이모지 SVG 화, 홈 목록 재구성, `--muted` 대비, 글자 크기·반경 토큰 정리.

## 준비 (처음 한 번)
```
powershell -ExecutionPolicy Bypass -File tools/setup-sdk.ps1   # JDK 17 · Android SDK(build-tools 35, platforms 34/36) · bundletool
npm install && npx playwright install chromium                 # 테스트
```
- `keystore/vocab3.jks` (릴리스 서명 키, alias `vocab3`) 와 `keystore/PASSWORD.txt` (비밀번호 한 줄) 를 넣어 둘 것 — 둘 다 git 제외.
  **업데이트는 반드시 이 키로 서명**해야 기존 설치 위에 올라간다. 키가 없으면 build.sh 가 `build/debug.jks` 디버그 키로 서명하고 `⚠⚠ DEBUG 키` 경고를 찍는다 — 그 APK 는 배포 금지.
- `gh auth status` 로 GitHub CLI 로그인 확인 (릴리스에 사용).
- v2.14 부터 `sdk/libs/*.jar`(setup 스크립트가 SHA-256 검증으로 받음)와 Android SDK build-tools 의 **d8** 이 필요하다 — WSL 의 apt(dx) 경로로는 빌드 안 됨.

## 일상 작업
```
bash build.sh        # → build/vocab3.apk (+ build/vocab3.aab)   ※ Claude Code 의 Bash 도구(Git Bash)에서
npm test             # 전체 UI 테스트. 개별: node tools/test_v2.js
/ship vX.Y "요약"    # 버전 올림 → 테스트 → 빌드 → release/ 파일·노트 → 커밋 → push + GitHub 릴리스 (APK 첨부)
/release vX.Y        # 이미 release/ 에 APK·노트가 있을 때 push + 릴리스만
```
- 기능을 바꾸면 관련 `tools/test_*.js` 를 고치거나 새 테스트를 추가하고, 스크린샷을 찍어 눈으로 확인한다.
- AI(OpenRouter·Gemini) 프롬프트/스키마를 바꾸면 stub 응답도 맞춰 준다. 실제 API 는 사용자의 키로만 호출된다(OpenRouter 는 유료).
- 버전 표기는 세 곳이 항상 같아야 한다: manifest versionName · `APP_VERSION` · 릴리스 태그.

## 하지 말 것
- `.secrets/`, `keystore/`, `release/`, `build/`, `sdk/`, `*.apk`, `*.aab` 커밋 금지 (.gitignore).
- API 키·비밀번호를 코드·문서·커밋 메시지에 적지 않는다.
- 작업은 main 에 직접 커밋. worktree 브랜치를 만들었으면 끝나고 main 에 합친 뒤 브랜치 삭제.
- 커밋 메시지는 한국어, 제목에 버전(`v2.1: …`).

## 영어 노트·AI 음성 (2026-10-18)
- 기존 dlg/dlgv 라우트와 S.dlg 키 유지, 화면 이름은 영어 노트. kind=note는 일기·문단, kind 없는 옛 기록은 migrate에서 dialog로 보정.
- 추가 창 기본 note: 그대로 저장은 AI 없이 sit 원문(줄바꿈 포함)+문단별 lines 저장. 원문 살려 정리는 최소 교정/번역. 원문 sit는 정리본과 별도 보관. 기존 A/B 생성은 dialog 모드. DED에도 kind 보존, 실패 수정 q 유지.
- assets/expressive.js: Gemini interactions TTS(gemini-3.8-flash-lite-tts), WAV Blob을 IndexedDB vocab3.voice/clips에 최대 약 24MB 저장(오래된 생성 순 삭제). JSON/Drive에는 음성·키 제외. 새 생성은 Gemini 키만 사용. stop 세대번호로 늦은 음성 차단; clear 뒤 요청은 캐시를 되살리지 않음.
- S.settings.expressiveVoice 기본 false. 영어 문장은 AI, 단어는 local TTS; queue/onSpoke로 순서 유지. dlgSay는 생성/재생 종료를 기다리고 실패하면 local TTS. pause/화면 이동/중단 시 취소. keepOn은 노트 재생과 ytKeep 합집합.
- Google 음성의 실제 억양/지연은 유효한 Gemini 키로 실기기 확인 필요. 자동검증은 API/재생 스텁 사용: tools/test_notes_voice.js 및 기존 tools/test_dlg.js.

## v2.41 더블탭 재생 분리
- `chooseTap(el,key,single,double)`가 한 번 톡을 400ms 보류. 같은 요소·동작의 두 번째 톡이 오면 timer 취소 후 double만 실행. `pendingTap`은 앱 전체 한 개, 다른 대상은 앞의 요청을 취소하고 마지막 동작만 유지.
- 학습 카드(가려진 예문도 두 번 톡이면 영어+해석만), 단어장 예문, 영어 노트, 유튜브 문장/단어, 받은 영상 좌우 두 번 톡에 적용. 뜻 칸·일반 버튼 등 두 번 톡 기능 없는 곳은 기존 즉시 동작.
- pointerdown에서 둘째 누름 동안 첫 동작 timer 정지; pointercancel/메뉴/모달/화면 이동/백그라운드/중단 및 원래 DOM 제거 때 대기 동작 취소. 재생을 시작한 뒤 취소하는 방식이 아니라 시작 자체를 막아 AI 음성 요청도 생기지 않음.
- 회귀 테스트 `tools/test_doubletap.js`: 음성·AI 호출·YouTube seek/play 횟수 0 확인, 싱글은 지연 후 1회 실행, 둘째 누름 유지·화면 이동 취소 확인.

## v2.43 쉐도잉 화면 스크롤
- `shPaint` 는 목록(#shList)의 지금 문장 표시(`.on`)만 바꾸고 스크롤하지 않는다. v2.42 는 재생 중 `scrollIntoView` 로 목록 줄을 따라가서, 다음 문장으로 넘어갈 때마다 위 카드가 화면 밖으로 밀렸다(사용자 보고). 다시 넣지 말 것 — 목록을 따라가게 하려면 카드를 고정(sticky)한 뒤에. 테스트 `tools/test_shadow.js` 의 "화면 안 내려감".
