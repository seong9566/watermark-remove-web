import { useState } from 'react'

import type { JobResult } from '../../../shared/job'
import { VisualText } from './VisualText'

interface Props {
  input: string
  result: JobResult
}

type Tab = 'result' | 'compare' | 'report'

const TABS: { key: Tab; label: string }[] = [
  { key: 'result', label: '결과' },
  { key: 'compare', label: '비교' },
  { key: 'report', label: '리포트' },
]

export function ResultPanel({ input, result }: Props) {
  const [tab, setTab] = useState<Tab>('result')
  const [copied, setCopied] = useState(false)

  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(result.output)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const hits = [...result.before.hits].sort((a, b) => b.count - a.count)
  const remaining = result.after.suspicious_total
  const rewritten = result.output !== input

  return (
    <section className="panel">
      <div className="tabs">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={tab === item.key ? 'tab tab--active' : 'tab'}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'result' && (
        <div className="pane">
          <button type="button" className="copy" onClick={() => void copy()}>
            {copied ? '복사됨' : '복사'}
          </button>
          <pre className="output">{result.output}</pre>
        </div>
      )}

      {tab === 'compare' && (
        <div className="compare">
          <div>
            <h3>원문</h3>
            <VisualText text={input} />
          </div>
          <div>
            <h3>정리 후</h3>
            <VisualText text={result.output} />
          </div>
        </div>
      )}

      {tab === 'report' && (
        <div className="pane">
          <h3 className="section">문장 재작성</h3>
          {rewritten ? (
            <p className="summary">
              문장 표현이 <strong>다시 쓰였습니다.</strong> {input.length.toLocaleString()}자 →{' '}
              {result.output.length.toLocaleString()}자
            </p>
          ) : (
            <p className="summary">문장 표현은 그대로입니다.</p>
          )}

          <h3 className="section">보이지 않는 문자</h3>
          <p className="summary">
            정리 전 <strong>{result.before.suspicious_total}</strong>개 발견 · 정리 후{' '}
            <strong className={remaining > 0 ? 'remaining' : undefined}>{remaining}</strong>개 남음
          </p>
          {remaining > 0 && (
            <p className="note">남은 항목은 의도적으로 보존된 문자일 수 있습니다.</p>
          )}
          {hits.length === 0 ? (
            <p className="note">
              {rewritten
                ? '원문에 보이지 않는 문자가 없었습니다. 위에서 바뀐 내용은 모두 문장 재작성 때문입니다.'
                : '발견된 항목이 없습니다.'}
            </p>
          ) : (
            <table className="report">
              <thead>
                <tr>
                  <th>코드포인트</th>
                  <th>이름</th>
                  <th>개수</th>
                  <th>분류</th>
                  <th>신뢰도</th>
                </tr>
              </thead>
              <tbody>
                {hits.map((hit) => (
                  <tr key={hit.codepoint}>
                    <td className="mono">{hit.codepoint}</td>
                    <td>{hit.label}</td>
                    <td className="num">{hit.count}</td>
                    <td>{hit.kind}</td>
                    <td>{hit.confidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  )
}
