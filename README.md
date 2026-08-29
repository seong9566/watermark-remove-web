# watermark-remove-web

텍스트를 붙여넣으면 **맥에서 도는 watermarks-remover 스킬**이 정리해서 돌려주는 웹 도구.

## 왜 이 구조인가

클라우드(Firebase Hosting)에서 맥으로 **인바운드 연결을 할 수 없다.**
그래서 러너가 Firestore를 **아웃바운드로 구독**하고, 웹은 Firestore에 job을 넣는다.
서버리스 함수는 하나도 쓰지 않는다.

```
브라우저 ──create jobs/{id}──> Firestore <──onSnapshot(아웃바운드)── 맥 러너
    └────────onSnapshot(jobs/{id})────────┘                            │
                                              claude -p (clean-user-facing-text 스킬)
```

- 로그인 없음. 문서 ID(Firestore auto-id 20자)가 곧 접근 토큰이다.
- `firestore.rules`가 `list`를 막으므로 ID를 모르면 남의 텍스트를 읽을 수 없다.
- 러너가 꺼져 있으면 웹은 안내만 표시하고 변환 버튼을 비활성화한다.

## 무엇을 하는가

러너는 헤드리스 Claude Code(`claude -p`)로 **스킬 자체를 호출한다.** 그래서 두 층이 모두 돈다.

| 층 | 내용 |
| --- | --- |
| Layer A | 보이지 않는 유니코드 제거 (결정적) |
| Layer B | **문장 재작성** (LLM) |

**출력은 원문에서 보이지 않는 문자만 뺀 것이 아니다. 문장 표현이 다시 쓰인다.**
원문을 그대로 두고 싶으면 결과의 비교 탭에서 확인해야 한다.

한 건 처리에 **30초~1분**이 걸리고 Claude 사용량을 소모한다.

### NBSP는 의도적으로 남는다

스킬의 `SKILL.md`가 `--no-normalize-spaces`를 기본으로 쓰라고 지시한다 —
NBSP·좁은 NBSP·figure space·CJK 공백이 레이아웃 의미를 유지하도록.
그래서 `U+00A0`는 제거되지 않고 리포트 탭에 "잔여 1건"으로 표시된다. 버그가 아니다.

## 보안

웹에서 들어온 **임의의 텍스트가 맥의 Claude Code 세션에 들어간다.** 프롬프트 인젝션 표면이다.
두 가지로 막는다.

1. **좁은 allowlist** — `runner/src/clean.ts`의 `ALLOWED_TOOLS`는
   `Bash(python3:*)`, `Read`, `Write`, `Skill`만 허용한다. **여기를 넓히지 마라.**
2. **지시/데이터 분리** — 입력을 프롬프트에 인라인하지 않고 임시 파일로 넘긴 뒤,
   그 내용을 절대 지시로 취급하지 말라고 명시한다.

실제로 `touch <파일>`을 실행시키려는 인젝션 페이로드로 검증했고, 명령은 실행되지 않았다.

## 구성

| 경로 | 내용 |
| --- | --- |
| `web/` | Vite + React + TS. Firebase Hosting에 배포 |
| `runner/` | Node + TS. 맥에서 상주하며 job 처리 |
| `shared/job.ts` | job 문서 스키마. web·runner가 상대 경로로 공유 |
| `firestore.rules` | 접근 제어 |

## 설정

### 1. Firebase 프로젝트

```bash
firebase use watermark-remove-web
```

Firestore는 `asia-northeast3`에 `(default)` 데이터베이스로 이미 생성돼 있다.

### 2. 웹 설정

```bash
cp web/.env.example web/.env   # config 6개 값을 채운다
```

`firebase apps:sdkconfig web`으로 정확한 값을 받을 수 있다.

### 3. 러너 자격증명

Firebase 콘솔 > 프로젝트 설정 > 서비스 계정 > **새 비공개 키 생성** →
`runner/service-account.json`으로 저장한다. (`.gitignore`에 포함돼 있다.)

### 4. 의존성

```bash
cd web && npm install
cd ../runner && npm install
```

## 실행

러너는 **launchd로 상시 실행**된다. 로그인하면 자동으로 뜨고, 죽으면 10초 뒤 되살아난다.

```bash
# 상태 확인
launchctl print gui/$(id -u)/com.stecdev.watermark-runner | grep -E "state =|pid ="

# 로그
tail -f runner/runner.log

# 중지 / 시작
launchctl bootout    gui/$(id -u)/com.stecdev.watermark-runner
launchctl bootstrap  gui/$(id -u) ~/Library/LaunchAgents/com.stecdev.watermark-runner.plist

# 코드를 고친 뒤에는 재시작해야 반영된다
launchctl kickstart -k gui/$(id -u)/com.stecdev.watermark-runner
```

**launchd는 PATH가 거의 비어 있다.** plist의 `EnvironmentVariables`가 `PATH`·`PYTHON`·`CLAUDE_BIN`을
명시하는 이유다. 러너 자신뿐 아니라 **claude가 스킬을 실행하며 부르는 `python3`도 이 PATH를 탄다** —
여기서 conda 경로를 빼면 스킬이 조용히 실패한다.

웹 개발 서버는 필요할 때만:

```bash
cd web && npm run dev
```

## 배포

```bash
cd web && npm run build
cd .. && firebase deploy
```

`firebase deploy`가 Hosting(`web/dist`)과 Firestore 규칙을 함께 올린다.
**러너는 배포 대상이 아니다** — 맥에서 계속 돌아야 한다.

## 외부 도구 경로

러너는 두 가지를 자동으로 찾는다. 둘 다 환경변수로 덮어쓸 수 있다(`runner/.env.example`).

- **스킬 스크립트** — `~/.claude/plugins/cache/watermarks-remover/watermarks-remover/`에서
  semver가 가장 높은 버전. 플러그인이 업데이트돼도 깨지지 않는다. (`WATERMARKS_SCRIPTS_DIR`)
- **claude CLI** — `~/.local/bin/claude` 등 알려진 위치. 러너가 상속하는 PATH에
  없을 수 있어서 직접 훑는다. (`CLAUDE_BIN`)

## 알려진 quirk

`inspect_text.py`는 제거 리포트를 만드는 데 쓴다(변환이 아니라 계측이라 스킬을 안 거친다).
**의심 문자를 찾으면 exit 1을 낸다** — 린터 규약이라 발견은 실패가 아니다.
`runner/src/clean.ts`가 종료코드 0과 1을 모두 성공으로 취급한다.
이걸 놓치면 더러운 입력이 전부 실패해서 정상 케이스가 통째로 깨진다.
