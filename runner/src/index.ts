import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cert, initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

import type { JobDoc } from '../../shared/job'
import { RUNNER_HEARTBEAT_MS } from '../../shared/job'
import { runClean } from './clean'
import { resolveScriptsDir } from './scriptsPath'

const RUNNER_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const VERSION = '0.1.0'

function loadCredentialPath(): string {
  const fromEnv = process.env.GOOGLE_APPLICATION_CREDENTIALS
  if (fromEnv && existsSync(fromEnv)) return fromEnv

  const fallback = join(RUNNER_DIR, 'service-account.json')
  if (existsSync(fallback)) return fallback

  console.error(
    [
      'Firebase 서비스 계정 키를 찾지 못했습니다.',
      '',
      'Firebase 콘솔 > 프로젝트 설정 > 서비스 계정 > 새 비공개 키 생성 으로 JSON 을 받아',
      `다음 위치에 두거나:  ${fallback}`,
      '환경변수로 경로를 지정하세요:  GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json',
    ].join('\n'),
  )
  process.exit(1)
}

const credentialPath = loadCredentialPath()
const serviceAccount = JSON.parse(readFileSync(credentialPath, 'utf8')) as {
  project_id: string
}

initializeApp({
  credential: cert(credentialPath),
  projectId: serviceAccount.project_id,
})

const db = getFirestore()

let scriptsDir: string
try {
  scriptsDir = resolveScriptsDir()
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}

console.log(`[runner] project=${serviceAccount.project_id}`)
console.log(`[runner] scripts=${scriptsDir}`)

// --- heartbeat -------------------------------------------------------------

const heartbeatRef = db.collection('meta').doc('runner')

async function writeHeartbeat(): Promise<void> {
  try {
    await heartbeatRef.set({
      lastSeenAt: FieldValue.serverTimestamp(),
      version: VERSION,
      scriptsDir,
    })
  } catch (error) {
    console.error('[runner] heartbeat 실패:', error instanceof Error ? error.message : error)
  }
}

void writeHeartbeat()
const heartbeatTimer = setInterval(() => void writeHeartbeat(), RUNNER_HEARTBEAT_MS)

// --- job queue -------------------------------------------------------------

const queued = new Set<string>()
let draining = false

async function processJob(jobId: string): Promise<void> {
  const ref = db.collection('jobs').doc(jobId)

  // 이미 다른 곳에서 집어간 job 은 건너뛴다.
  const claimed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists) return null
    const data = snap.data() as JobDoc
    if (data.status !== 'pending') return null
    tx.update(ref, { status: 'running', updatedAt: FieldValue.serverTimestamp() })
    return data
  })

  if (!claimed) return

  console.log(`[runner] job ${jobId} 시작 (${claimed.input.length}자)`)

  try {
    const result = await runClean(claimed.input)
    await ref.update({
      status: 'done',
      result,
      updatedAt: FieldValue.serverTimestamp(),
    })
    console.log(
      `[runner] job ${jobId} 완료 — 발견 ${result.before.suspicious_total} / 잔여 ${result.after.suspicious_total}`,
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await ref.update({
      status: 'error',
      error: message,
      updatedAt: FieldValue.serverTimestamp(),
    })
    console.error(`[runner] job ${jobId} 실패: ${message}`)
  }
}

/** 파이썬 프로세스가 무더기로 뜨지 않도록 한 번에 하나씩만 처리한다. */
async function drain(): Promise<void> {
  if (draining) return
  draining = true
  try {
    while (queued.size > 0) {
      const jobId = queued.values().next().value as string
      queued.delete(jobId)
      await processJob(jobId)
    }
  } finally {
    draining = false
  }
}

const unsubscribe = db
  .collection('jobs')
  .where('status', '==', 'pending')
  .onSnapshot(
    (snapshot) => {
      for (const change of snapshot.docChanges()) {
        if (change.type === 'added') queued.add(change.doc.id)
      }
      void drain()
    },
    (error) => {
      console.error('[runner] 구독 오류:', error.message)
    },
  )

console.log('[runner] 대기 중 — Ctrl+C 로 종료')

// --- shutdown --------------------------------------------------------------

let shuttingDown = false

function shutdown(signal: string): void {
  if (shuttingDown) return
  shuttingDown = true
  console.log(`\n[runner] ${signal} 수신 — 종료합니다`)
  clearInterval(heartbeatTimer)
  unsubscribe()
  process.exit(0)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
