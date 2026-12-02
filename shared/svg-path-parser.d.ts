export type PathPoint = [number, number]

export interface ResolvedArcParams {
  rx: number
  ry: number
  rotation: number
  largeArc: number
  sweep: number
}

export interface ResolvedPathGeometry {
  c1?: PathPoint
  c2?: PathPoint
  cp?: PathPoint
  reflected?: boolean
  arc?: ResolvedArcParams
}

export interface ParsedSvgPathCommand {
  cmd: string
  params: number[]
  rawParams: string[]
  start: PathPoint
  end: PathPoint
  resolved?: ResolvedPathGeometry
}

export interface ParseSvgPathOptions {
  includeGeometry?: boolean
}

export declare function parseSvgPath(d: string, options?: ParseSvgPathOptions): ParsedSvgPathCommand[]
export declare function isCornerArc90(segment: ParsedSvgPathCommand): boolean
export declare function analyzeArrowheads(commands: ParsedSvgPathCommand[]): {
  orthoHeads: number[]
  diagHeads: number[]
}
