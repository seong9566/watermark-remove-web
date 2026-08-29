import type { RunnerState } from '../hooks/useRunnerStatus'

interface Props {
  state: RunnerState
}

export function RunnerBadge({ state }: Props) {
  if (state === 'checking') {
    return (
      <div className="badge badge--checking">
        <span className="dot" aria-hidden="true" />
        러너 상태 확인 중…
      </div>
    )
  }

  if (state === 'online') {
    return (
      <div className="badge badge--online">
        <span className="dot" aria-hidden="true" />
        맥 러너 연결됨
      </div>
    )
  }

  return (
    <div className="badge badge--offline">
      <div className="badge__row">
        <span className="dot" aria-hidden="true" />
        맥 러너가 꺼져 있습니다
      </div>
      <p className="badge__hint">맥에서 러너를 실행하세요.</p>
      <code className="badge__code">
        launchctl kickstart -k gui/$(id -u)/com.stecdev.watermark-runner
      </code>
    </div>
  )
}
