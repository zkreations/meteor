import fs from 'node:fs/promises'
import path from 'node:path'
import config from '../../config/icons.config.js'
import { logInfo } from '../../pipeline/fs-utils.js'
import { resolveIconIr } from '../../pipeline/icons-ir.js'
import { escapeXmlAttr } from '../../pipeline/svg-utils.js'

export function buildIncludableContent(processedIcons) {
  const items = processedIcons.map(({ iconName, innerContent }) => {
    return `\n      <b:case value='${escapeXmlAttr(iconName)}'/>${innerContent}`
  })

  return `<b:includable id='@meteor'>
  <svg expr:class='"i i-" + data:icon' viewBox='${escapeXmlAttr(config.runtimeDefaults.viewBox)}'>
    <b:class cond='data:class' expr:name='data:class'/>
    <b:attr expr:value='data:color' name='stroke'/>
    <b:attr expr:value='data:size' name='width'/>
    <b:attr expr:value='data:size' name='height'/>
    <b:attr expr:value='data:strokeWidth' name='stroke-width'/>
    <b:switch var='data:icon'>${items.join('')}
      <b:default/><b:attr expr:value='data:icon' name='data-i'/><circle cx="12" cy="12" r="10"/>
    </b:switch>
  </svg>
</b:includable>`
}

export async function generateCoreIncludable(iconIr) {
  const { processed } = await resolveIconIr(iconIr)
  const includable = buildIncludableContent(processed)
  const dist = path.join(config.outputDir, config.includableFilename)

  await fs.mkdir(path.dirname(dist), { recursive: true })
  await fs.writeFile(dist, includable, 'utf8')

  logInfo('Includable file generated successfully.')
}
