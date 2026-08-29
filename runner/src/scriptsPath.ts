import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const PLUGIN_CACHE = join(
  homedir(),
  '.claude',
  'plugins',
  'cache',
  'watermarks-remover',
  'watermarks-remover',
)

const REQUIRED = ['clean_text.py', 'inspect_text.py']

function hasRequiredScripts(dir: string): boolean {
  return REQUIRED.every((name) => existsSync(join(dir, name)))
}

/** "0.10.0" 이 "0.9.0" 보다 높도록 숫자 파트별로 비교한다. */
function compareVersionDesc(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10))
  const pb = b.split('.').map((n) => Number.parseInt(n, 10))
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i += 1) {
    const x = Number.isFinite(pa[i]) ? pa[i] : 0
    const y = Number.isFinite(pb[i]) ? pb[i] : 0
    if (x !== y) return y - x
  }
  return 0
}

/**
 * watermarks-remover 의 service/scripts 디렉터리를 찾는다.
 * 플러그인 업데이트로 버전 디렉터리가 바뀌므로 경로를 하드코딩하지 않는다.
 */
export function resolveScriptsDir(): string {
  const override = process.env.WATERMARKS_SCRIPTS_DIR
  if (override) {
    if (!hasRequiredScripts(override)) {
      throw new Error(
        `WATERMARKS_SCRIPTS_DIR 가 가리키는 곳에 clean_text.py / inspect_text.py 가 없습니다: ${override}`,
      )
    }
    return override
  }

  const tried: string[] = []

  if (existsSync(PLUGIN_CACHE)) {
    const versions = readdirSync(PLUGIN_CACHE, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort(compareVersionDesc)

    for (const version of versions) {
      const dir = join(PLUGIN_CACHE, version, 'service', 'scripts')
      tried.push(dir)
      if (hasRequiredScripts(dir)) return dir
    }
  } else {
    tried.push(PLUGIN_CACHE)
  }

  throw new Error(
    [
      'watermarks-remover 스크립트를 찾지 못했습니다.',
      '찾아본 경로:',
      ...tried.map((p) => `  - ${p}`),
      '',
      'WATERMARKS_SCRIPTS_DIR 환경변수로 직접 지정할 수 있습니다.',
    ].join('\n'),
  )
}

/** Python 실행 파일. PYTHON 환경변수로 덮어쓸 수 있다. */
export function resolvePython(): string {
  return process.env.PYTHON || 'python3'
}

/**
 * claude CLI 실행 파일. 러너가 상속하는 PATH 에 ~/.local/bin 이 없을 수 있으므로
 * 알려진 설치 위치를 직접 훑는다. CLAUDE_BIN 으로 덮어쓸 수 있다.
 */
export function resolveClaude(): string {
  const override = process.env.CLAUDE_BIN
  if (override) {
    if (!existsSync(override)) {
      throw new Error(`CLAUDE_BIN 이 가리키는 실행 파일이 없습니다: ${override}`)
    }
    return override
  }

  const candidates = [
    join(homedir(), '.local', 'bin', 'claude'),
    '/opt/homebrew/bin/claude',
    '/usr/local/bin/claude',
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }

  throw new Error(
    [
      'claude CLI 를 찾지 못했습니다.',
      '찾아본 경로:',
      ...candidates.map((p) => `  - ${p}`),
      '',
      'CLAUDE_BIN 환경변수로 직접 지정할 수 있습니다.',
    ].join('\n'),
  )
}
