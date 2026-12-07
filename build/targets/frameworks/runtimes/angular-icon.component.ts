import type { MeteorIconData } from './types'
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

/* __DEFAULTS_START__ */
const DEFAULTS = {
  size: 24,
  strokeWidth: 2,
  color: 'currentColor',
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
}
/* __DEFAULTS_END__ */

@Component({
  selector: 'meteor-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host { display: inline-flex; line-height: 0; }'],
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      [attr.viewBox]="viewBox"
      [attr.fill]="fill"
      [attr.stroke]="color()"
      [attr.stroke-width]="strokeWidth()"
      [attr.stroke-linecap]="strokeLinecap"
      [attr.stroke-linejoin]="strokeLinejoin"
      [attr.class]="computedClass()"
      aria-hidden="true"
    >
      @for (node of icon().nodes; track $index) {
        @switch (node.tag) {
          @case ('path') {
            <svg:path
              [attr.d]="node.attrs['d']"
              [attr.fill]="node.attrs['fill']"
              [attr.fill-rule]="node.attrs['fill-rule']"
              [attr.clip-rule]="node.attrs['clip-rule']"
              [attr.stroke]="node.attrs['stroke']"
              [attr.stroke-width]="node.attrs['stroke-width']"
              [attr.opacity]="node.attrs['opacity']"
              [attr.transform]="node.attrs['transform']"
            />
          }
          @case ('circle') {
            <svg:circle
              [attr.cx]="node.attrs['cx']"
              [attr.cy]="node.attrs['cy']"
              [attr.r]="node.attrs['r']"
              [attr.fill]="node.attrs['fill']"
              [attr.stroke]="node.attrs['stroke']"
              [attr.stroke-width]="node.attrs['stroke-width']"
              [attr.opacity]="node.attrs['opacity']"
              [attr.transform]="node.attrs['transform']"
            />
          }
          @case ('ellipse') {
            <svg:ellipse
              [attr.cx]="node.attrs['cx']"
              [attr.cy]="node.attrs['cy']"
              [attr.rx]="node.attrs['rx']"
              [attr.ry]="node.attrs['ry']"
              [attr.fill]="node.attrs['fill']"
              [attr.stroke]="node.attrs['stroke']"
              [attr.stroke-width]="node.attrs['stroke-width']"
              [attr.opacity]="node.attrs['opacity']"
              [attr.transform]="node.attrs['transform']"
            />
          }
          @case ('rect') {
            <svg:rect
              [attr.x]="node.attrs['x']"
              [attr.y]="node.attrs['y']"
              [attr.width]="node.attrs['width']"
              [attr.height]="node.attrs['height']"
              [attr.rx]="node.attrs['rx']"
              [attr.ry]="node.attrs['ry']"
              [attr.fill]="node.attrs['fill']"
              [attr.stroke]="node.attrs['stroke']"
              [attr.stroke-width]="node.attrs['stroke-width']"
              [attr.opacity]="node.attrs['opacity']"
              [attr.transform]="node.attrs['transform']"
            />
          }
          @case ('line') {
            <svg:line
              [attr.x1]="node.attrs['x1']"
              [attr.y1]="node.attrs['y1']"
              [attr.x2]="node.attrs['x2']"
              [attr.y2]="node.attrs['y2']"
              [attr.stroke]="node.attrs['stroke']"
              [attr.stroke-width]="node.attrs['stroke-width']"
              [attr.opacity]="node.attrs['opacity']"
              [attr.transform]="node.attrs['transform']"
            />
          }
          @case ('polyline') {
            <svg:polyline
              [attr.points]="node.attrs['points']"
              [attr.fill]="node.attrs['fill']"
              [attr.stroke]="node.attrs['stroke']"
              [attr.stroke-width]="node.attrs['stroke-width']"
              [attr.opacity]="node.attrs['opacity']"
              [attr.transform]="node.attrs['transform']"
            />
          }
          @case ('polygon') {
            <svg:polygon
              [attr.points]="node.attrs['points']"
              [attr.fill]="node.attrs['fill']"
              [attr.stroke]="node.attrs['stroke']"
              [attr.stroke-width]="node.attrs['stroke-width']"
              [attr.opacity]="node.attrs['opacity']"
              [attr.transform]="node.attrs['transform']"
            />
          }
        }
      }
    </svg>
  `,
})
export class MeteorIcon {
  readonly icon = input.required<MeteorIconData>()
  readonly size = input<string | number>(DEFAULTS.size)
  readonly strokeWidth = input<string | number>(DEFAULTS.strokeWidth)
  readonly color = input<string>(DEFAULTS.color)
  readonly svgClass = input<string>('')

  protected readonly viewBox = DEFAULTS.viewBox
  protected readonly fill = DEFAULTS.fill
  protected readonly strokeLinecap = DEFAULTS.strokeLinecap
  protected readonly strokeLinejoin = DEFAULTS.strokeLinejoin

  protected readonly computedClass = computed(() => {
    const extra = this.svgClass().trim()
    const base = `i i-${this.icon().name}`
    return extra
      ? `${base} ${extra}`
      : base
  })
}
