import { describe, expect, it } from 'vitest'
import { classifyChanges, formatGithubOutputs } from '../../build/ci-changes.js'
import { FRAMEWORK_KEYS } from '../../shared/packages-registry.js'

describe('ci change classifier', () => {
  it('enables all verification domains except releaseCheck when runAll is true', () => {
    expect(classifyChanges({ runAll: true })).toEqual({
      lint: true,
      corePackages: true,
      releaseCheck: false,
      docs: true,
      frameworks: [...FRAMEWORK_KEYS],
    })
  })

  it('disables every job when no files changed', () => {
    expect(classifyChanges({ files: [] })).toEqual({
      lint: false,
      corePackages: false,
      releaseCheck: false,
      docs: false,
      frameworks: [],
    })
  })

  it('runs only lint for non-code repository markdown and YAML files', () => {
    expect(classifyChanges({
      files: [
        'CODE_OF_CONDUCT.md',
        'SECURITY.md',
        '.github/ISSUE_TEMPLATE/bug-report.yml',
      ],
    })).toEqual({
      lint: true,
      corePackages: false,
      releaseCheck: false,
      docs: false,
      frameworks: [],
    })
  })

  it('skips every job for non-lintable static files', () => {
    expect(classifyChanges({
      files: ['LICENSE', 'assets/logo.png'],
    })).toEqual({
      lint: false,
      corePackages: false,
      releaseCheck: false,
      docs: false,
      frameworks: [],
    })
  })

  it('runs only lint and docs for docs-only changes', () => {
    expect(classifyChanges({
      files: ['docs/src/pages/index.astro', 'docs/src/styles/global.css'],
    })).toEqual({
      lint: true,
      corePackages: false,
      releaseCheck: false,
      docs: true,
      frameworks: [],
    })
  })

  it('skips framework harnesses when only icon metadata JSON changes', () => {
    expect(classifyChanges({
      files: ['icons/home.json'],
    })).toEqual({
      lint: true,
      corePackages: true,
      releaseCheck: false,
      docs: true,
      frameworks: [],
    })
  })

  it('triggers core, docs, and all frameworks when an icon SVG changes', () => {
    expect(classifyChanges({
      files: ['icons/home.svg'],
    })).toEqual({
      lint: false,
      corePackages: true,
      releaseCheck: false,
      docs: true,
      frameworks: [...FRAMEWORK_KEYS],
    })
  })

  it('selects only the affected framework for generator and harness changes', () => {
    expect(classifyChanges({
      files: ['build/targets/frameworks/vue.js'],
    })).toEqual({
      lint: true,
      corePackages: true,
      releaseCheck: false,
      docs: false,
      frameworks: ['vue'],
    })

    expect(classifyChanges({
      files: ['test/frameworks/vue/src/vue.test.js'],
    })).toEqual({
      lint: true,
      corePackages: false,
      releaseCheck: false,
      docs: false,
      frameworks: ['vue'],
    })
  })

  it('maps react-like generator and runtime files to both react and preact', () => {
    const expectedFrameworks = FRAMEWORK_KEYS.filter(fw => fw === 'react' || fw === 'preact')

    expect(classifyChanges({
      files: ['build/targets/frameworks/react-like.js'],
    })).toEqual({
      lint: true,
      corePackages: true,
      releaseCheck: false,
      docs: false,
      frameworks: expectedFrameworks,
    })

    expect(classifyChanges({
      files: ['build/targets/frameworks/runtimes/react-like.js'],
    })).toEqual({
      lint: true,
      corePackages: true,
      releaseCheck: false,
      docs: false,
      frameworks: expectedFrameworks,
    })
  })

  it('does not confuse react-native with react when matching framework filenames', () => {
    expect(classifyChanges({
      files: ['build/targets/frameworks/react-native.js'],
    })).toEqual({
      lint: true,
      corePackages: true,
      releaseCheck: false,
      docs: false,
      frameworks: ['react-native'],
    })
  })

  it('triggers docs alongside astro framework changes', () => {
    expect(classifyChanges({
      files: ['build/targets/frameworks/astro.js'],
    })).toEqual({
      lint: true,
      corePackages: true,
      releaseCheck: false,
      docs: true,
      frameworks: ['astro'],
    })
  })

  it('uses lightweight releaseCheck for release-please bump-only PRs', () => {
    expect(classifyChanges({
      headRef: 'release-please--branches--main',
      files: [
        'CHANGELOG.md',
        '.release-please-manifest.json',
        'package.json',
        'packages/core/package.json',
        'packages/react/package.json',
      ],
    })).toEqual({
      lint: true,
      corePackages: false,
      releaseCheck: true,
      docs: false,
      frameworks: [],
    })
  })

  it('falls back to full classification if a release-please PR touches unexpected files', () => {
    expect(classifyChanges({
      headRef: 'release-please--branches--main',
      files: ['package.json', 'icons/home.svg'],
    })).toEqual({
      lint: true,
      corePackages: true,
      releaseCheck: false,
      docs: true,
      frameworks: [...FRAMEWORK_KEYS],
    })
  })

  it('runs lightweight releaseCheck for README.md and release-please-config.json', () => {
    expect(classifyChanges({
      files: ['README.md'],
    })).toEqual({
      lint: true,
      corePackages: false,
      releaseCheck: true,
      docs: false,
      frameworks: [],
    })

    expect(classifyChanges({
      files: ['release-please-config.json'],
    })).toEqual({
      lint: true,
      corePackages: false,
      releaseCheck: true,
      docs: false,
      frameworks: [],
    })
  })

  it('formats GitHub Actions outputs correctly', () => {
    const output = formatGithubOutputs({
      lint: true,
      corePackages: false,
      releaseCheck: false,
      docs: true,
      frameworks: ['astro'],
    })

    expect(output).toBe([
      'lint=true',
      'core_packages=false',
      'release_check=false',
      'docs=true',
      'has_frameworks=true',
      'frameworks=["astro"]',
    ].join('\n'))
  })
})
