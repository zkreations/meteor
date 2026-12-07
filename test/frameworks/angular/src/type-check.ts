import { Component } from '@angular/core'
import { AlarmClock, ArrowRight, MeteorIcon, Tag } from '@meteor-icons/angular'
import Hamlet from '@meteor-icons/angular/icons/hamlet'

@Component({
  selector: 'test-consumer',
  imports: [MeteorIcon],
  template: `
    <meteor-icon [icon]="AlarmClock" [size]="32" [strokeWidth]="1.25" color="#ff0000" svgClass="hero" />
    <meteor-icon [icon]="ArrowRight" svgClass="mini" />
    <meteor-icon [icon]="Tag" size="20" />
    <meteor-icon [icon]="Hamlet" />
  `,
})
export class TestConsumerComponent {
  protected readonly AlarmClock = AlarmClock
  protected readonly ArrowRight = ArrowRight
  protected readonly Tag = Tag
  protected readonly Hamlet = Hamlet
}
