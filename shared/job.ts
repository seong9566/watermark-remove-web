export type JobStatus = 'pending' | 'running' | 'done' | 'error'

/** inspect_text.py --json 의 hits 배열 원소. */
export interface InspectHit {
  codepoint: string
  label: string
  count: number
  kind: string
  confidence: string
  sample_offsets: number[]
}

/** inspect_text.py --json 의 최상위 응답. */
export interface InspectReport {
  length: number
  suspicious_total: number
  hits: InspectHit[]
  notes: string[]
}

/** clean_text.py --stats 가 stderr 로 내보내는 JSON. */
export interface CleanStats {
  input_length: number
  output_length: number
  removed: Record<string, number>
  replaced: Record<string, number>
  removed_count: number
  replaced_count: number
  nfkc_changed: boolean
}

export interface JobResult {
  output: string
  stats: CleanStats
  /** 정리 전 입력에 대한 inspect 결과. 화면의 제거 리포트는 이걸 쓴다. */
  before: InspectReport
  /** 정리 후 출력에 대한 inspect 결과. 남은 것이 있는지 보여준다. */
  after: InspectReport
}

/** Firestore `jobs/{jobId}` 문서. */
export interface JobDoc {
  status: JobStatus
  input: string
  createdAt: unknown
  updatedAt: unknown
  result?: JobResult
  error?: string
}

/** Firestore `meta/runner` 문서. 러너 생존 표시. */
export interface RunnerHeartbeat {
  lastSeenAt: unknown
  version: string
  scriptsDir: string
}

/** heartbeat 가 이 시간(ms) 이상 오래되면 러너가 꺼진 것으로 본다. */
export const RUNNER_STALE_MS = 15_000

/** 러너가 heartbeat 를 쓰는 주기(ms). */
export const RUNNER_HEARTBEAT_MS = 5_000

/** 입력 텍스트 최대 길이. web 과 firestore.rules 양쪽에서 강제한다. */
export const MAX_INPUT_LENGTH = 100_000
