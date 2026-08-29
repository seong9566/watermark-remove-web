import { visualizeInvisibles } from '../lib/visualize'

interface Props {
  text: string
}

/** 보이지 않는 문자를 코드포인트 칩으로 드러내 보여준다. */
export function VisualText({ text }: Props) {
  const segments = visualizeInvisibles(text)

  return (
    <pre className="visual">
      {segments.map((segment, index) =>
        segment.kind === 'text' ? (
          <span key={index}>{segment.value}</span>
        ) : (
          <span key={index} className="chip" title={segment.codepoint}>
            {segment.codepoint}
          </span>
        ),
      )}
    </pre>
  )
}
