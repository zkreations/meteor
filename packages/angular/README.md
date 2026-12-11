![cover](https://raw.githubusercontent.com/zkreations/meteor/main/packages/angular/assets/cover.png)

<p align="center">
  <a href="https://github.com/zkreations/meteor/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-teal" alt="License"></a>
  <a href="https://www.npmjs.com/package/@meteor-icons/angular"><img src="https://img.shields.io/npm/v/@meteor-icons/angular" alt="Version"></a>
  <a href="https://www.npmjs.com/package/@meteor-icons/angular"><img src="https://img.shields.io/npm/dt/@meteor-icons/angular" alt="Total Downloads"></a>
  <a href="https://www.npmjs.com/package/@meteor-icons/angular"><img src="https://img.shields.io/github/release-date/zkreations/meteor" alt="Last Release"></a>
</p>

<p align="center">
  <a href="https://meteoricons.com/"><strong>Browse at meteoricons.com →</strong></a>
</p>

## About

A lightweight, tree-shakeable icon library for Angular applications based on Meteor Icons.

## Features

- Tree-shakeable: import only what you use
- Designed for Angular
- Fully customizable through props
- Inline SVG rendering
- Optimized for performance

## Installation

```sh
npm install @meteor-icons/angular
```

Requires `@angular/core >=19.0.0` (standalone signal-based `<meteor-icon>` component, zoneless-ready).

## Usage

Use named imports for a compact developer experience.

```ts
import { Component } from '@angular/core'
import { Code, MeteorIcon, Star } from '@meteor-icons/angular'

@Component({
  selector: 'app-example',
  imports: [MeteorIcon],
  template: '<meteor-icon [icon]="Code" />',
})
export class ExampleComponent {
  protected readonly Code = Code
  protected readonly Star = Star
}
```

You can also import by subpath if you prefer explicit per-file imports.

```ts
import Code from '@meteor-icons/angular/icons/code'
```

Both styles are tree-shakeable in modern production bundlers.

## Props

All icons share the same props:

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `icon` | *MeteorIconData* | required | Icon data imported from `@meteor-icons/angular` or subpath |
| `size` | *string \| number* | 24 | Sets width and height |
| `color` | *string* | currentColor | Defines the stroke color |
| `strokeWidth` | *string \| number* | 2 | Controls stroke thickness |
| `svgClass` | *string* | '' | Additional CSS classes applied to the inner SVG |

### Styling with CSS

Every icon includes self-contained SVG presentation attributes (`width`, `height`, `stroke`, `stroke-width`, `fill="none"`). Because presentation attributes have zero CSS specificity, global rules targeting `.i` or utility classes (such as Tailwind) override them automatically without extra configuration:

```css
.i {
  stroke-width: var(--i-stroke, 2);
  width: var(--i-size, 24px);
  height: var(--i-size, 24px);
  stroke: var(--i-color, currentColor);
}
```

### Example

```ts
import { Component } from '@angular/core'
import { Code, MeteorIcon } from '@meteor-icons/angular'

@Component({
  selector: 'app-example',
  imports: [MeteorIcon],
  template: `
    <meteor-icon
      [icon]="Code"
      [size]="48"
      color="red"
      [strokeWidth]="1"
      svgClass="icon-large"
    />
  `,
})
export class ExampleComponent {
  protected readonly Code = Code
}
```

## Best Practices

- Import only the icons you need
- Use currentColor to inherit color from parent elements
- Prefer CSS classes over inline styles for consistency

## Contributing

All icons are created by [Daniel Abel](https://twitter.com/danieI_abel), but contributions are welcome.

### Guidelines

- Ensure visual consistency across icons
- Keep SVG code clean and optimized
- Provide clear references when requesting new icons
- Contributions must be original work

## Support

For more information, see [CONTRIBUTING.md](https://github.com/zkreations/meteor/blob/main/CONTRIBUTING.md). You can also support the project by [buying a coffee](https://ko-fi.com/zkreations).

## License

Meteor Icons is licensed under the MIT License.
