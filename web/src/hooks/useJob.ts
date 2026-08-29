import { addDoc, collection, doc, onSnapshot, serverTimestamp } from 'firebase/firestore'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { JobResult, JobStatus } from '../../../shared/job'
import { db } from '../firebase'

interface UseJob {
  submit: (input: string) => Promise<void>
  reset: () => void
  status: JobStatus | 'idle'
  result: JobResult | null
  error: string | null
}

export function useJob(): UseJob {
  const [status, setStatus] = useState<JobStatus | 'idle'>('idle')
  const [result, setResult] = useState<JobResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const unsubscribeRef = useRef<(() => void) | null>(null)

  const detach = useCallback(() => {
    unsubscribeRef.current?.()
    unsubscribeRef.current = null
  }, [])

  useEffect(() => detach, [detach])

  const reset = useCallback(() => {
    detach()
    setStatus('idle')
    setResult(null)
    setError(null)
  }, [detach])

  const submit = useCallback(
    async (input: string) => {
      detach()
      setResult(null)
      setError(null)
      setStatus('pending')

      try {
        // firestore.rules 가 이 4개 필드만 허용한다. 다른 필드를 넣으면 create 가 거부된다.
        const ref = await addDoc(collection(db, 'jobs'), {
          status: 'pending',
          input,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })

        unsubscribeRef.current = onSnapshot(
          doc(db, 'jobs', ref.id),
          (snapshot) => {
            const data = snapshot.data()
            if (!data) return
            setStatus(data.status as JobStatus)
            if (data.status === 'done') {
              setResult((data.result ?? null) as JobResult | null)
              detach()
            } else if (data.status === 'error') {
              setError(typeof data.error === 'string' ? data.error : '알 수 없는 오류')
              detach()
            }
          },
          (snapshotError) => {
            setStatus('error')
            setError(snapshotError.message)
            detach()
          },
        )
      } catch (submitError) {
        setStatus('error')
        setError(submitError instanceof Error ? submitError.message : String(submitError))
      }
    },
    [detach],
  )

  return { submit, reset, status, result, error }
}
