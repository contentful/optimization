# Changelog

## [2.2.1](https://github.com/contentful/optimization/compare/optimization-nextjs-v2.2.0...optimization-nextjs-v2.2.1) (2026-12-10)

### Bug Fixes

- **react-web:** add OptimizedEntry wrapperProps and server display: contents ([#609](https://github.com/contentful/optimization/issues/609)) ([ff9db83](https://github.com/contentful/optimization/commit/ff9db8394fabce672727d947747b33c0ff8aeba5))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-react-web bumped to 2.2.1

## [2.2.0](https://github.com/contentful/optimization/compare/optimization-nextjs-v2.1.3...optimization-nextjs-v2.2.0) (2026-12-09)

### Features

- **react-web:** allow flexible OptimizedEntry host element ([#607](https://github.com/contentful/optimization/issues/607)) ([0d6c8b3](https://github.com/contentful/optimization/commit/0d6c8b31a2dd7faa7246d5217e8e02e04c2b0d68))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-react-web bumped to 2.2.0

## [2.1.3](https://github.com/contentful/optimization/compare/optimization-nextjs-v2.1.2...optimization-nextjs-v2.1.3) (2026-11-06)

### Bug Fixes

- **api-client:** standardize profile contracts for Insights ([#583](https://github.com/contentful/optimization/issues/583)) ([b5240b0](https://github.com/contentful/optimization/commit/b5240b04092e6ace0489831939dfd57702618c1d))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 2.2.1
    - @contentful/optimization-react-web bumped to 2.1.3

## [2.1.2](https://github.com/contentful/optimization/compare/optimization-nextjs-v2.1.1...optimization-nextjs-v2.1.2) (2026-11-04)

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 2.2.0
    - @contentful/optimization-react-web bumped to 2.1.2

## [2.1.1](https://github.com/contentful/optimization/compare/optimization-nextjs-v2.1.0...optimization-nextjs-v2.1.1) (2026-10-21)

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 2.1.1
    - @contentful/optimization-react-web bumped to 2.1.1

## [2.1.0](https://github.com/contentful/optimization/compare/optimization-nextjs-v2.0.2...optimization-nextjs-v2.1.0) (2026-10-19)

### Features

- **runtime:** support request-level location across SDKs [NT-4321] ([#552](https://github.com/contentful/optimization/issues/552)) ([9ea0ef4](https://github.com/contentful/optimization/commit/9ea0ef4d8d2d50fd8c6217834a7b2a32113bed83))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 2.1.0
    - @contentful/optimization-react-web bumped to 2.1.0

## [2.0.2](https://github.com/contentful/optimization/compare/optimization-nextjs-v2.0.1...optimization-nextjs-v2.0.2) (2026-10-16)

### Reverts

- **runtime:** defer server preview and browser commit ([#548](https://github.com/contentful/optimization/issues/548)) ([28f12f5](https://github.com/contentful/optimization/commit/28f12f53652047b2fd6dc2526390aa8bcf2d5780))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 2.0.2
    - @contentful/optimization-react-web bumped to 2.0.2

## [2.0.1](https://github.com/contentful/optimization/compare/optimization-nextjs-v2.0.0...optimization-nextjs-v2.0.1) (2026-09-23)

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 2.0.1
    - @contentful/optimization-react-web bumped to 2.0.1

## [2.0.0](https://github.com/contentful/optimization/compare/optimization-nextjs-v1.3.0...optimization-nextjs-v2.0.0) (2026-09-21)

### ⚠ BREAKING CHANGES

- **api-client:** SDK configuration now requires spaceId instead of clientId and defaults environment to master instead of main. The Experience and Insights API route contracts, native SDK initialization APIs, Web Component attributes, and exported API schemas have also changed. Existing consumers must migrate before upgrading.

### Features

- **api-client:** migrate Experience API to v3 and Insights API to v2 ([fa0896c](https://github.com/contentful/optimization/commit/fa0896cc6a59138165c87120e6030e38871b9cbd))

### Bug Fixes

- **deps:** remediate pnpm audit findings ([#505](https://github.com/contentful/optimization/issues/505)) ([b293d74](https://github.com/contentful/optimization/commit/b293d742368fa1c396bcbc222fa3792b559b3deb))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 2.0.0
    - @contentful/optimization-react-web bumped to 2.0.0

## [1.3.0](https://github.com/contentful/optimization/compare/optimization-nextjs-v1.2.0...optimization-nextjs-v1.3.0) (2026-08-21)

### Features

- **nextjs:** add App Router initial Experience parity ([#452](https://github.com/contentful/optimization/issues/452)) ([919c993](https://github.com/contentful/optimization/commit/919c9930e26b0324232d5c4a4e4939b7d20716f5))
- **runtime:** add initial Experience sequencing ([#451](https://github.com/contentful/optimization/issues/451)) ([a3738ae](https://github.com/contentful/optimization/commit/a3738aea6707746709662f39a274f05ee050a8f5))
- **runtime:** emit component interactions only at start and end [NT-3966] ([#458](https://github.com/contentful/optimization/issues/458)) ([ddca28d](https://github.com/contentful/optimization/commit/ddca28de2135f8918e4c40ba0f5d4a40c5c439d2))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 1.2.1
    - @contentful/optimization-react-web bumped to 1.3.0

## [1.2.0](https://github.com/contentful/optimization/compare/optimization-nextjs-v1.1.0...optimization-nextjs-v1.2.0) (2026-08-10)

### Features

- **core:** fetch managed Contentful entries by slug ([#420](https://github.com/contentful/optimization/issues/420)) ([4ce8cd5](https://github.com/contentful/optimization/commit/4ce8cd57268fefca913acf602fc21c47c3d06eee))
- **core:** support heterogeneous optimized entry types ([#413](https://github.com/contentful/optimization/issues/413)) ([2a3a9c8](https://github.com/contentful/optimization/commit/2a3a9c8d002975ebd1508e6344eb3bcccbc1a46f))

### Bug Fixes

- **nextjs:** modernize App Router request handling and managed content loading ([#422](https://github.com/contentful/optimization/issues/422)) ([0b4c314](https://github.com/contentful/optimization/commit/0b4c3141f9ae3b59e172c6697cef758e9f1fcea0))
- **repo:** align empty variant presentation ([#418](https://github.com/contentful/optimization/issues/418)) ([a8acb8f](https://github.com/contentful/optimization/commit/a8acb8fda7c04503356176eff942388659410744))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 1.2.0
    - @contentful/optimization-react-web bumped to 1.2.0

## [1.1.0](https://github.com/contentful/optimization/compare/optimization-nextjs-v1.0.1...optimization-nextjs-v1.1.0) (2026-07-29)

### Features

- **nextjs:** add cache-safe optimization handoff support ([#379](https://github.com/contentful/optimization/issues/379)) ([a169e6d](https://github.com/contentful/optimization/commit/a169e6d993fbca309d6ab3c44642fcca423dbb58))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 1.1.0
    - @contentful/optimization-react-web bumped to 1.1.0

## [1.0.1](https://github.com/contentful/optimization/compare/optimization-nextjs-v1.0.0...optimization-nextjs-v1.0.1) (2026-07-15)

### Bug Fixes

- **publish:** update package release status metadata ([#375](https://github.com/contentful/optimization/issues/375)) ([84a04fa](https://github.com/contentful/optimization/commit/84a04faf42e4d8b3d022be38a7b7d5f83de86b50))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 1.0.1
    - @contentful/optimization-react-web bumped to 1.0.1
    - @contentful/optimization-web bumped to 1.0.1

## [1.0.0](https://github.com/contentful/optimization/compare/optimization-nextjs-v0.1.0-alpha18...optimization-nextjs-v1.0.0) (2026-07-14)

### Features

- **repo:** new semantic versioning and CD process ([#363](https://github.com/contentful/optimization/issues/363)) ([031227f](https://github.com/contentful/optimization/commit/031227f5f4d463ac72acf36043ffe75a5e73a501))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @contentful/optimization-node bumped to 1.0.0
    - @contentful/optimization-react-web bumped to 1.0.0
    - @contentful/optimization-web bumped to 1.0.0

## Changelog
