![cover](https://raw.githubusercontent.com/zkreations/meteor/main/assets/cover.png)

<p align="center">
  <a href="https://github.com/zkreations/meteor/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-teal" alt="License"></a>
  <a href="https://www.npmjs.com/package/@meteor-icons/react-native"><img src="https://img.shields.io/npm/v/@meteor-icons/react-native" alt="Version"></a>
  <a href="https://www.npmjs.com/package/@meteor-icons/react-native"><img src="https://img.shields.io/npm/dt/@meteor-icons/react-native" alt="Total Downloads"></a>
  <a href="https://www.npmjs.com/package/@meteor-icons/react-native"><img src="https://img.shields.io/github/release-date/zkreations/meteor" alt="Last Release"></a>
</p>

<p align="center">
  <a href="https://meteoricons.com/"><strong>Browse at meteoricons.com →</strong></a>
</p>

## About

A lightweight, tree-shakeable icon library for React Native applications based on Meteor Icons.

## Features

- Tree-shakeable: import only what you use
- Designed for React Native
- Fully customizable through props
- Inline SVG rendering
- Optimized for performance

## Installation

```sh
npm install @meteor-icons/react-native
```

Requires `react >= 18` and `react-native-svg >= 13`:

```sh
npm install react-native-svg
```

## Usage

Use named imports for a compact developer experience.

```tsx
import { Code, Star } from '@meteor-icons/react-native'

export default function App() {
  return <Code color="#000" />
}
```

You can also import by subpath if you prefer explicit per-file imports.

```tsx
import Code from '@meteor-icons/react-native/icons/code'
```

Both styles are tree-shakeable in modern production bundlers.

## Props

All icons share the same props:

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `size` | *string \| number* | 24 | Sets width and height |
| `color` | *string* | currentColor | Defines the stroke color |
| `strokeWidth` | *string \| number* | 2 | Controls stroke thickness |
| `...rest` | *SvgProps* | - | Any valid react-native-svg SvgProps |

### Styling in React Native

Pass `color`, `size`, `strokeWidth`, `style`, or NativeWind `className` directly to any icon component. Unlike the web packages, no default `className` is injected.

### Example

```tsx
import { Code } from '@meteor-icons/react-native'

export default function App() {
  return (
    <Code
      size={48}
      color="red"
      strokeWidth={1}
      accessibilityLabel="code icon"
    />
  )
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
