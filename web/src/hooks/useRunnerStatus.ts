import { doc, onSnapshot, Timestamp } from 'firebase/firestore'
import { useEffect, useState } from 'react'

import { RUNNER_STALE_MS } from '../../../shared/job'
import { db } from '../firebase'

export type RunnerState = 'checking' | 'online' | 'offline'

interface RunnerStatus {
  state: RunnerState
  online: boolean
  lastSeenAt: Date | null
  scriptsDir: string | null
}

export function useRunnerStatus(): RunnerStatus {
  const [lastSeenAt, setLastSeenAt] = useState<Date | null>(null)
  const [scriptsDir, setScriptsDir] = useState<string | null>(null)
  // 생존 판정의 기준. 서버 타임스탬프를 브라우저 시계와 빼면 시계 오차가 그대로
  // 판정에 들어간다(실측에서 서버가 2초 앞섰다). 브라우저 시계가 서버보다
  // RUNNER_STALE_MS 이상 앞서면 멀쩡한 러너가 영구히 꺼진 것으로 보인다.
  // 그래서 시각을 비교하지 않고, 스냅샷을 마지막으로 받은 시각만 본다.
  // 러너가 heartbeat 를 쓸 때마다 문서가 바뀌어 스냅샷이 오므로 이걸로 충분하다.
  const [receivedAt, setReceivedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  // 스냅샷이든 에러든 한 번이라도 응답을 받았는지.
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'meta', 'runner'),
      (snapshot) => {
        setSettled(true)
        const data = snapshot.data()
        if (!data) {
          setReceivedAt(null)
          setLastSeenAt(null)
          setScriptsDir(null)
          return
        }
        setReceivedAt(Date.now())
        const stamp = data.lastSeenAt
        setLastSeenAt(stamp instanceof Timestamp ? stamp.toDate() : null)
        setScriptsDir(typeof data.scriptsDir === 'string' ? data.scriptsDir : null)
      },
      () => {
        setSettled(true)
        setReceivedAt(null)
        setLastSeenAt(null)
        setScriptsDir(null)
      },
    )
    return unsubscribe
  }, [])

  // 스냅샷이 안 오면 상태가 저절로 바뀌지 않으므로 주기적으로 재평가한다.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const online = receivedAt !== null && now - receivedAt < RUNNER_STALE_MS
  // 첫 스냅샷이 오기 전에 '꺼짐'을 보여주면 매 로드마다 경고가 번쩍인다.
  // 실측상 첫 스냅샷까지 0.4초쯤 걸린다.
  const state: RunnerState = online ? 'online' : settled ? 'offline' : 'checking'

  return { state, online, lastSeenAt, scriptsDir }
}
