const escape = require('escape-string-regexp')
const { getDefaultConfig } = require('expo/metro-config')
const fs = require('fs')
const path = require('path')
const { getBundleModeMetroConfig } = require('react-native-worklets/bundleMode')

const config = getDefaultConfig(__dirname)
const { transformer, resolver } = config
const defaultWatchFolders = config.watchFolders ?? []

const root = path.resolve(__dirname, '..')
const rootPak = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

const modules = [
  '@babel/runtime',
  'metro-runtime',
  'react-native-web',
  ...Object.keys({
    ...rootPak.dependencies,
    ...rootPak.peerDependencies,
  }),
]

// Bundle Mode (react-native-streamdown) writes generated worklet modules here on the fly.
const workletsOutput = path.join(__dirname, 'node_modules/react-native-worklets/.worklets')
fs.mkdirSync(workletsOutput, { recursive: true })

module.exports = getBundleModeMetroConfig({
  ...config,

  projectRoot: __dirname,
  watchFolders: [...defaultWatchFolders, root, workletsOutput],

  // We need to make sure that only one version is loaded for peerDependencies
  // So we blocklist them at the root, and alias them to the versions in example's node_modules
  resolver: {
    ...resolver,
    blockList: [
      new RegExp(`^${escape(path.join(root, 'node_modules'))}\\/.*$`),
      // Worktrees of this repo live under .claude/: edits there must not refresh the app.
      new RegExp(`^${escape(path.join(root, '.claude'))}\\/.*$`),
    ],
    extraNodeModules: modules.reduce((acc, name) => {
      acc[name] = path.join(__dirname, 'node_modules', name)
      return acc
    }, {}),
    // Left at Metro's default (on): Expo SDK 58 packages reach each other through
    // `exports` subpaths, e.g. @expo/metro-runtime importing `@expo/log-box/LogBox`.
  },

  transformer: {
    ...transformer,
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true,
      },
    }),
  },
})
