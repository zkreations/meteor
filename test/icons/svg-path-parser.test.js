import { describe, expect, it } from 'vitest'
import { analyzeArrowheads, isCornerArc90, parseSvgPath } from '../../build/core/svg-path-parser.js'

describe('svg-path-parser', () => {
  it('parses compact SVGO arc flags without spaces (noSpaceAfterFlags)', () => {
    const cmds = parseSvgPath('M20 9H8a4 4 0 00-4 4v7m0-1a1 1 0 016.4-2.5')

    expect(cmds).toHaveLength(6)
    expect(cmds[2]).toMatchObject({
      cmd: 'a',
      params: [4, 4, 0, 0, 0, -4, 4],
      rawParams: ['4', '4', '0', '0', '0', '-4', '4'],
      start: [8, 9],
      end: [4, 13],
    })
    expect(cmds[5]).toMatchObject({
      cmd: 'a',
      params: [1, 1, 0, 0, 1, 6.4, -2.5],
      rawParams: ['1', '1', '0', '0', '1', '6.4', '-2.5'],
      start: [4, 19],
      end: [10.4, 16.5],
    })
  })

  it('handles implicit L/l after M/m and multiple subpaths with Z/z', () => {
    const cmds = parseSvgPath('M2 2 10 2v8H2z m1 1 2 2')

    expect(cmds.map(c => c.cmd)).toEqual(['M', 'L', 'v', 'H', 'z', 'm', 'l'])
    expect(cmds[4].end).toEqual([2, 2])
    expect(cmds[5]).toMatchObject({
      start: [2, 2],
      end: [3, 3],
    })
    expect(cmds[6]).toMatchObject({
      start: [3, 3],
      end: [5, 5],
    })
  })

  it('handles leading-dot decimals, negative numbers without spaces, and scientific notation', () => {
    const cmds = parseSvgPath('M.5-.5l1.5-2.25c1e-1 0 .25.5 1 1')

    expect(cmds[0].end).toEqual([0.5, -0.5])
    expect(cmds[1].rawParams).toEqual(['1.5', '-2.25'])
    expect(cmds[2].rawParams).toEqual(['1e-1', '0', '.25', '.5', '1', '1'])
    expect(cmds[2].end).toEqual([3, -1.75])
  })

  it('throws on malformed arc flags or missing numbers', () => {
    expect(() => parseSvgPath('M0 0A4 4 0 20 4 4')).toThrow(/arc flag/i)
    expect(() => parseSvgPath('M0')).toThrow(/Expected number/i)
    expect(() => parseSvgPath('10 10')).toThrow(/Expected SVG path command/i)
  })

  it('identifies 90-degree corner arcs and arrowhead geometry', () => {
    const cornerCmds = parseSvgPath('M8 9a4 4 0 00-4 4')
    expect(isCornerArc90(cornerCmds[1])).toBe(true)

    const fullCircleCmds = parseSvgPath('M12 2a10 10 0 100 20')
    expect(isCornerArc90(fullCircleCmds[1])).toBe(false)

    const diagArrow = parseSvgPath('m12 19 7-7-7-7m7 7H5')
    expect(analyzeArrowheads(diagArrow)).toEqual({
      orthoHeads: [],
      diagHeads: [7],
    })

    const orthoArrow = parseSvgPath('M7 17 17 7M7 7h10v10')
    expect(analyzeArrowheads(orthoArrow)).toEqual({
      orthoHeads: [10],
      diagHeads: [],
    })
  })

  it('resolves cubic, quadratic, reflected, and arc geometry when includeGeometry is enabled', () => {
    const baseCmds = parseSvgPath('M0 0C2 0 4 2 6 4S10 8 12 6')
    expect(baseCmds[1].resolved).toBeUndefined()

    const cubicCmds = parseSvgPath('M0 0C2 0 4 2 6 4s4 4 6 2', { includeGeometry: true })
    expect(cubicCmds[1].resolved).toEqual({
      c1: [2, 0],
      c2: [4, 2],
      reflected: false,
    })
    expect(cubicCmds[2].resolved).toEqual({
      c1: [8, 6],
      c2: [10, 8],
      reflected: true,
    })

    const quadCmds = parseSvgPath('M2 10Q6 2 10 10t8 0', { includeGeometry: true })
    expect(quadCmds[1].resolved).toEqual({
      cp: [6, 2],
      reflected: false,
    })
    expect(quadCmds[2].resolved).toEqual({
      cp: [14, 18],
      reflected: true,
    })

    const arcCmds = parseSvgPath('M8 9a4 4 15 10-4 4', { includeGeometry: true })
    expect(arcCmds[1].resolved).toEqual({
      arc: {
        rx: 4,
        ry: 4,
        rotation: 15,
        largeArc: 1,
        sweep: 0,
      },
    })
  })
})
