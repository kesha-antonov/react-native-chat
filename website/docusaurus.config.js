// @ts-check
import { themes as prismThemes } from 'prism-react-renderer'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import seo from './plugins/seo.js'

const REPO = 'https://github.com/kesha-antonov/react-native-chat'
const NPM = 'https://www.npmjs.com/package/@kesha-antonov/react-native-chat'
const SITE = 'https://kesha-antonov.com/react-native-chat'
const TAGLINE = 'Chat UI for React Native, Expo and the web, with streaming AI messages'

// Describes the library to search engines, on every page.
const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareSourceCode',
  name: 'React Native Chat',
  description: TAGLINE,
  codeRepository: REPO,
  programmingLanguage: 'TypeScript',
  runtimePlatform: 'React Native',
  license: 'https://opensource.org/licenses/MIT',
  url: SITE,
  author: { '@type': 'Person', '@id': 'https://kesha-antonov.com/#person', name: 'Kesha Antonov', url: 'https://kesha-antonov.com/' },
}

// The sitemap gives every page the date of the last commit that touched the
// site. Without git history (a tarball, a shallow clone with no match) the
// dates are left out.
function docsLastModified() {
  try {
    const date = execFileSync(
      'git',
      ['log', '-1', '--format=%cs', '--', '.'],
      { cwd: fileURLToPath(new URL('.', import.meta.url)), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim()
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined
  }
  catch {
    return undefined
  }
}
const LASTMOD = docsLastModified()

// Every page gets that one date.
const sitemapWithDates = {
  createSitemapItems: async ({ defaultCreateSitemapItems, ...rest }) => {
    // The root is listed without its trailing slash (plugins/slashless-root.js)
    const items = (await defaultCreateSitemapItems(rest)).map(item => ({ ...item, url: item.url.replace(/\/$/, '') }))
    return LASTMOD ? items.map(item => ({ ...item, lastmod: LASTMOD })) : items
  },
}

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'React Native Chat',
  tagline: TAGLINE,

  favicon: 'https://kesha-antonov.com/favicon.ico',
  headTags: [
    { tagName: 'link', attributes: { rel: 'icon', type: 'image/png', sizes: '192x192', href: 'https://kesha-antonov.com/favicon-192.png' } },
    { tagName: 'link', attributes: { rel: 'apple-touch-icon', href: 'https://kesha-antonov.com/apple-touch-icon.png' } },
    { tagName: 'script', attributes: { type: 'application/ld+json' }, innerHTML: JSON.stringify(structuredData) },
  ],
  url: 'https://kesha-antonov.com',
  baseUrl: '/react-native-chat/',
  organizationName: 'kesha-antonov',
  projectName: 'react-native-chat',
  trailingSlash: false,
  plugins: ['./plugins/slashless-root.js', './plugins/seo.js'],

  onBrokenLinks: 'throw',

  markdown: {
    parseFrontMatter: seo.parseFrontMatter,
    // The pages came from README.md and carry raw HTML that MDX would reject,
    // so they stay CommonMark.
    format: 'detect',
    hooks: { onBrokenMarkdownLinks: 'throw' },
  },

  i18n: { defaultLocale: 'en', locales: ['en'] },

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          routeBasePath: '/',
          sidebarPath: './sidebars.js',
          editUrl: `${REPO}/edit/main/website/`,
        },
        blog: false,
        sitemap: sitemapWithDates,
        theme: { customCss: './src/css/custom.css' },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      image: 'img/social-card.png',
      colorMode: { respectPrefersColorScheme: true },
      navbar: {
        title: 'React Native Chat',
        items: [
          { type: 'docSidebar', sidebarId: 'docs', position: 'left', label: 'Docs' },
          { href: REPO, label: 'GitHub', position: 'right' },
          { href: NPM, label: 'npm', position: 'right' },
          { href: 'https://github.com/sponsors/kesha-antonov', label: 'Sponsor', position: 'right' },
        ],
      },
      footer: {
        style: 'dark',
        links: [
          {
            title: 'Docs',
            items: [
              { label: 'Installation', to: '/installation' },
              { label: 'Build a chat screen', to: '/build-a-chat-screen' },
              { label: 'Chat libraries compared', to: '/chat-ui-libraries' },
              { label: 'Usage', to: '/usage' },
              { label: 'Props', to: '/props' },
              { label: 'Guides', to: '/guides' },
            ],
          },
          {
            title: 'More',
            items: [
              { label: 'GitHub', href: REPO },
              { label: 'npm', href: NPM },
              { label: 'Issues', href: `${REPO}/issues` },
              { label: 'Changelog', href: `${REPO}/blob/main/CHANGELOG.md` },
            ],
          },
          {
            title: 'Built by',
            items: [
              { label: 'Kesha Antonov', href: 'https://kesha-antonov.com' },
              { label: 'Hire a React Native lead engineer', href: 'https://kesha-antonov.com/react-native-developer' },
              { label: 'GitHub profile', href: 'https://github.com/kesha-antonov' },
              { label: 'Sponsor', href: 'https://github.com/sponsors/kesha-antonov' },
            ],
          },
          {
            title: 'More libraries',
            items: [
              { label: 'React Native Zoom Reanimated', href: 'https://kesha-antonov.com/react-native-zoom-reanimated' },
              { label: 'React Native Background Downloader', href: 'https://kesha-antonov.com/react-native-background-downloader' },
              { label: 'React Native ActionCable', href: 'https://kesha-antonov.com/react-native-action-cable' },
              { label: 'React Native Cloud Sync', href: 'https://kesha-antonov.com/react-native-cloud-sync' },
            ],
          },
        ],
        copyright: `Copyright © ${new Date().getFullYear()} Kesha Antonov.`,
      },
      prism: {
        theme: prismThemes.github,
        darkTheme: prismThemes.dracula,
        additionalLanguages: ['bash', 'json', 'ruby', 'java', 'kotlin', 'objectivec'],
      },
    }),
}

export default config
