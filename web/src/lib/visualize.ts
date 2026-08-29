export type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'mark'; value: string; codepoint: string }

// U+0020 이 아닌 공백류. 눈으로는 일반 공백과 구분되지 않는다.
const SPACE_MARKS = new Set([
  0x00a0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009,
  0x200a, 0x202f, 0x205f, 0x3000,
])

function isMark(codePoint: number, char: string): boolean {
  // 개행과 탭은 정상적인 서식이므로 표시하지 않는다.
  if (char === '\n' || char === '\r' || char === '\t') return false
  if (SPACE_MARKS.has(codePoint)) return true
  if (codePoint >= 0xfe00 && codePoint <= 0xfe0f) return true // variation selector
  if (codePoint >= 0x180b && codePoint <= 0x180f) return true // Mongolian FVS
  if (codePoint === 0x3164 || codePoint === 0xffa0) return true // Hangul filler
  return /\p{Cf}|\p{Co}/u.test(char)
}

function toCodepoint(codePoint: number): string {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`
}

/**
 * 보이지 않는 문자를 눈에 보이는 세그먼트로 쪼갠다.
 * inspect 결과의 sample_offsets 는 이름 그대로 표본이라 전부가 아니므로 쓰지 않고
 * 문자열을 직접 훑는다.
 */
export function visualizeInvisibles(text: string): Segment[] {
  const segments: Segment[] = []
  let buffer = ''

  const flush = (): void => {
    if (buffer) {
      segments.push({ kind: 'text', value: buffer })
      buffer = ''
    }
  }

  for (const char of text) {
    const codePoint = char.codePointAt(0)
    if (codePoint !== undefined && isMark(codePoint, char)) {
      flush()
      segments.push({ kind: 'mark', value: char, codepoint: toCodepoint(codePoint) })
    } else {
      buffer += char
    }
  }

  flush()
  return segments
}
