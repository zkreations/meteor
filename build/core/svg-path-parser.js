const NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i

const CMD_PARAM_COUNTS = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
}

function isSeparator(ch) {
  return ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n' || ch === ','
}

function isAsciiLetter(ch) {
  const code = ch.charCodeAt(0)
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
}

function skipSeparators(str, index) {
  let pos = index
  while (pos < str.length && isSeparator(str[pos])) {
    pos++
  }
  return pos
}

/**
 * Parses an SVG `d` path string according to the SVG path grammar,
 * including compact 1-bit arc flags emitted by SVGO (`noSpaceAfterFlags: true`).
 *
 * @param {string} d
 * @returns {Array<{ cmd: string, params: number[], rawParams: string[], start: [number, number], end: [number, number] }>} Parsed path commands with start and end coordinates.
 */
export function parseSvgPath(d) {
  if (typeof d !== 'string') {
    throw new TypeError('SVG path `d` must be a string')
  }

  const len = d.length
  const commands = []
  let i = 0
  let cmd = null
  let cx = 0
  let cy = 0
  let sx = 0
  let sy = 0

  while (true) {
    i = skipSeparators(d, i)
    if (i >= len) {
      break
    }

    if (isAsciiLetter(d[i])) {
      cmd = d[i]
      i++

      if (cmd === 'Z' || cmd === 'z') {
        commands.push({
          cmd,
          params: [],
          rawParams: [],
          start: [cx, cy],
          end: [sx, sy],
        })
        cx = sx
        cy = sy
        cmd = null
        continue
      }
    }
    else if (cmd === null) {
      throw new Error(`Expected SVG path command at index ${i} in "${d}"`)
    }

    const upper = cmd.toUpperCase()
    const paramCount = CMD_PARAM_COUNTS[upper]
    if (paramCount === undefined) {
      throw new Error(`Unsupported SVG path command "${cmd}" in "${d}"`)
    }

    const rawParams = []
    const params = []

    for (let idx = 0; idx < paramCount; idx++) {
      i = skipSeparators(d, i)

      if (upper === 'A' && (idx === 3 || idx === 4)) {
        if (i < len && (d[i] === '0' || d[i] === '1')) {
          rawParams.push(d[i])
          params.push(Number(d[i]))
          i++
        }
        else {
          throw new Error(`Invalid arc flag at index ${i} in "${d}"`)
        }
      }
      else {
        const match = NUMBER_RE.exec(d.slice(i))
        if (!match) {
          throw new Error(`Expected number at index ${i} in "${d}"`)
        }
        rawParams.push(match[0])
        params.push(Number(match[0]))
        i += match[0].length
      }
    }

    const start = [cx, cy]
    const isRel = cmd === cmd.toLowerCase()
    let nx = cx
    let ny = cy
    const emittedCmd = cmd

    if (upper === 'M') {
      nx = isRel
        ? cx + params[0]
        : params[0]
      ny = isRel
        ? cy + params[1]
        : params[1]
      sx = nx
      sy = ny
      // Subsequent coordinate pairs after M/m are implicit L/l
      cmd = isRel ? 'l' : 'L'
    }
    else if (upper === 'L' || upper === 'T') {
      nx = isRel
        ? cx + params[0]
        : params[0]
      ny = isRel
        ? cy + params[1]
        : params[1]
    }
    else if (upper === 'H') {
      nx = isRel
        ? cx + params[0]
        : params[0]
    }
    else if (upper === 'V') {
      ny = isRel
        ? cy + params[0]
        : params[0]
    }
    else if (upper === 'C') {
      nx = isRel
        ? cx + params[4]
        : params[4]
      ny = isRel
        ? cy + params[5]
        : params[5]
    }
    else if (upper === 'S' || upper === 'Q') {
      nx = isRel
        ? cx + params[2]
        : params[2]
      ny = isRel
        ? cy + params[3]
        : params[3]
    }
    else if (upper === 'A') {
      nx = isRel
        ? cx + params[5]
        : params[5]
      ny = isRel
        ? cy + params[6]
        : params[6]
    }

    commands.push({
      cmd: emittedCmd,
      params,
      rawParams,
      start,
      end: [nx, ny],
    })

    cx = nx
    cy = ny
  }

  return commands
}

/**
 * Checks whether an arc command is a 90-degree rounded corner (`|dx| ~= rx && |dy| ~= ry`).
 *
 * @param {{ cmd: string, params: number[], start: [number, number], end: [number, number] }} segment
 * @returns {boolean} True when the arc spans a 90-degree corner.
 */
export function isCornerArc90(segment) {
  if (segment.cmd.toUpperCase() !== 'A') {
    return false
  }

  const [rx, ry] = segment.params
  const dx = Math.abs(segment.end[0] - segment.start[0])
  const dy = Math.abs(segment.end[1] - segment.start[1])
  return dx > 0 && dy > 0 && Math.abs(dx - rx) < 1e-3 && Math.abs(dy - ry) < 1e-3
}

/**
 * Detects orthogonal L-shaped and diagonal V-shaped arrowheads formed by consecutive line commands.
 *
 * @param {ReturnType<typeof parseSvgPath>} commands
 * @returns {{ orthoHeads: number[], diagHeads: number[] }} Detected orthogonal and diagonal arrowhead arm lengths.
 */
export function analyzeArrowheads(commands) {
  const orthoHeads = []
  const diagHeads = []
  const lineCmds = new Set(['L', 'H', 'V'])

  for (let idx = 0; idx < commands.length - 1; idx++) {
    const s1 = commands[idx]
    const s2 = commands[idx + 1]

    if (!lineCmds.has(s1.cmd.toUpperCase()) || !lineCmds.has(s2.cmd.toUpperCase())) {
      continue
    }

    if (Math.abs(s1.end[0] - s2.start[0]) > 1e-6 || Math.abs(s1.end[1] - s2.start[1]) > 1e-6) {
      continue
    }

    const dx1 = s1.end[0] - s1.start[0]
    const dy1 = s1.end[1] - s1.start[1]
    const dx2 = s2.end[0] - s2.start[0]
    const dy2 = s2.end[1] - s2.start[1]

    const isOrthoPair
      = (Math.abs(dx1) < 1e-6 && Math.abs(dy2) < 1e-6)
        || (Math.abs(dy1) < 1e-6 && Math.abs(dx2) < 1e-6)

    if (isOrthoPair) {
      const len1 = Math.max(Math.abs(dx1), Math.abs(dy1))
      const len2 = Math.max(Math.abs(dx2), Math.abs(dy2))
      if (Math.abs(len1 - len2) < 1e-6 && len1 > 0) {
        orthoHeads.push(len1)
      }
      continue
    }

    const isDiagPair
      = Math.abs(Math.abs(dx1) - Math.abs(dy1)) < 1e-6
        && Math.abs(Math.abs(dx2) - Math.abs(dy2)) < 1e-6
        && Math.abs(Math.abs(dx1) - Math.abs(dx2)) < 1e-6
        && Math.abs(dx1) > 0
        && Math.abs(dx1 * dx2 + dy1 * dy2) < 1e-6

    if (isDiagPair) {
      diagHeads.push(Math.abs(dx1))
    }
  }

  return { orthoHeads, diagHeads }
}
