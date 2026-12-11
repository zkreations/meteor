import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as AngularBarrel from '@meteor-icons/angular'
import AlarmClockSubpath from '@meteor-icons/angular/icons/alarm-clock'
import ArrowRightSubpath from '@meteor-icons/angular/icons/arrow-right'
import HamletSubpath from '@meteor-icons/angular/icons/hamlet'
import MobileSubpath from '@meteor-icons/angular/icons/mobile'
import TagSubpath from '@meteor-icons/angular/icons/tag'
import { describe, expect, it } from 'vitest'
import {
  getSourceIconNames,
  WORKSPACE_ROOT,
} from '../../_shared/contract-helpers.mjs'

const angularPkgDir = resolve(WORKSPACE_ROOT, 'packages/angular')
const coreIconsJson = resolve(WORKSPACE_ROOT, 'packages/core/exports/icons.json')

function toPascalCase(value) {
  return value
    .split('-')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

describe('@meteor-icons/angular', () => {
  it('exports MeteorIcon standalone component with Ivy partial metadata and all 500 icons', () => {
    expect(typeof AngularBarrel.MeteorIcon).toBe('function')
    expect(AngularBarrel.MeteorIcon.ɵcmp).toBeDefined()
    expect(AngularBarrel.MeteorIcon.ɵcmp.standalone).toBe(true)
    expect(AngularBarrel.MeteorIcon.ɵcmp.selectors).toEqual([
      ['meteor-icon'],
    ])

    const iconNames = getSourceIconNames()
    const dtsSource = readFileSync(resolve(angularPkgDir, 'dist/types/meteor-icons-angular.d.ts'), 'utf8')

    for (const name of iconNames) {
      const pascal = toPascalCase(name)
      const iconData = AngularBarrel[pascal]
      expect(iconData, `missing runtime export ${pascal}`).toBeDefined()
      expect(iconData.name).toBe(name)
      expect(Array.isArray(iconData.nodes)).toBe(true)
      expect(dtsSource).toContain(pascal)
    }
  })

  it('matches core icon IR across barrel and subpath imports', () => {
    const coreMap = JSON.parse(readFileSync(coreIconsJson, 'utf8'))
    const samples = [
      ['alarm-clock', AlarmClockSubpath, AngularBarrel.AlarmClock],
      ['arrow-right', ArrowRightSubpath, AngularBarrel.ArrowRight],
      ['hamlet', HamletSubpath, AngularBarrel.Hamlet],
      ['mobile', MobileSubpath, AngularBarrel.Mobile],
      ['tag', TagSubpath, AngularBarrel.Tag],
    ]

    for (const [name, subpathIcon, barrelIcon] of samples) {
      expect(subpathIcon).toEqual(barrelIcon)
      expect(subpathIcon.name).toBe(name)
      expect(subpathIcon.nodes).toEqual(coreMap[name].nodes)
    }
  })
})
