import { useState } from 'react'

import { MAX_INPUT_LENGTH } from '../../shared/job'
import { ResultPanel } from './components/ResultPanel'
import { RunnerBadge } from './components/RunnerBadge'
import { useJob } from './hooks/useJob'
import { useRunnerStatus } from './hooks/useRunnerStatus'

export default function App() {
  const [input, setInput] = useState('')
  const [submitted, setSubmitted] = useState('')
  const { state: runnerState, online } = useRunnerStatus()
  const { submit, status, result, error } = useJob()

  const busy = status === 'pending' || status === 'running'
  const tooLong = input.length > MAX_INPUT_LENGTH
  const canSubmit = online && !busy && input.trim().length > 0 && !tooLong

  const onSubmit = (): void => {
    setSubmitted(input)
    void submit(input)
  }

  return (
    <main>
      <header className="header">
        <h1>워터마크 제거</h1>
        <p>맥의 watermarks-remover 스킬로 텍스트를 정리합니다.</p>
      </header>

      <RunnerBadge state={runnerState} />

      <textarea
        className="input"
        value={input}
        onChange={(event) => setInput(event.target.value)}
        placeholder="여기에 텍스트를 붙여넣으세요"
        rows={12}
        spellCheck={false}
      />
      <div className={tooLong ? 'count count--over' : 'count'}>
        {input.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()}자
      </div>

      <button type="button" className="submit" disabled={!canSubmit} onClick={onSubmit}>
        {busy ? '처리 중…' : '정리하기'}
      </button>

      {busy && (
        <p className="waiting">
          스킬이 보이지 않는 문자를 제거하고 문장을 다듬는 중입니다. 30초에서 1분쯤 걸립니다.
        </p>
      )}

      <p className="disclaimer">
        스킬은 보이지 않는 문자를 지울 뿐 아니라 <strong>문장 표현도 다시 씁니다.</strong> 원문을 그대로
        두고 싶다면 결과를 비교 탭에서 확인하세요.
      </p>

      {status === 'error' && error && <div className="error">{error}</div>}

      {status === 'done' && result && <ResultPanel input={submitted} result={result} />}
    </main>
  )
}
