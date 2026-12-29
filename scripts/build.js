import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { buildSync, transformSync } from 'esbuild';
import { escapeHtml } from '../src/js/util.js';
import { dealRows, loadPeople, renderRows } from './contributors.js';
import { loadContent } from './content.js';
import { referenceFor, symbolTable } from './reference.js';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const WORK = join(ROOT, 'build'); // the scripts with their content, before bundling
const ENTRIES = ['home', 'topic', 'account'];
const STYLES = [
  'fonts',
  'base',
  'hero',
  'playground',
  'sketch',
  'contributors',
  'game',
  'chart',
  'share',
  'pages',
  'dark',
];
// Paid font, so it is not in the repo. The site falls back to Schibsted Grotesk without it.
const LICENSED_FONT = join(ROOT, 'licensed-fonts/tomato-grotesk-medium.woff2');
const CARD_COLOURS = ['#ffecb0', '#ffcfdd', '#ecf6cf', '#d5ecff', '#e6defc', '#ffe0d8'];
const OPTION_ICONS = ['at', 'hash', 'timer', 'list-numbers']; // used by src/js/options.js
const MONO_PRELOAD =
  '<link rel="preload" href="/assets/fonts/jetbrains-mono-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>\n';
const PAGE_ORDER = ['code', 'typing', 'maths'];

const readText = (...path) => readFileSync(join(ROOT, ...path), 'utf8');

const site = JSON.parse(readText('site.config.json'));
const repoUrl = `https://github.com/${site.repo}`;
const { sections, symbols } = loadContent();
const topics = sections.flatMap((section) => section.topics);
const pageTopics = PAGE_ORDER.flatMap((id) =>
  topics.filter((topic) => topic.section === id && topic.page),
);

// Templates

const templates = Object.fromEntries(
  readdirSync(join(ROOT, 'src/templates')).map((file) => [
    basename(file, '.html'),
    readText('src/templates', file).trim(),
  ]),
);

/** Fills {{name}} from values or other templates, and {{icon:name}} with an icon. */
function render(name, values = {}) {
  return templates[name].replace(/\{\{(icon:)?([\w-]+)\}\}/g, (match, isIcon, key) => {
    if (isIcon) return `<svg class="icon" aria-hidden="true"><use href="#i-${key}"/></svg>`;
    if (key in values) return values[key];
    if (key in templates) return render(key, values);
    throw new Error(`Unknown placeholder ${match} in ${name}.html`);
  });
}

const icons = Object.fromEntries(
  readdirSync(join(ROOT, 'src/icons'))
    .filter((file) => file.endsWith('.svg'))
    .map((file) => [basename(file, '.svg'), readText('src/icons', file).trim()]),
);

function sprite(html, extra = []) {
  const used = new Set([...html.matchAll(/#i-([\w-]+)/g)].map((match) => match[1]).concat(extra));
  return [...used]
    .map((name) => {
      if (!icons[name]) throw new Error(`Missing icon src/icons/${name}.svg`);
      return icons[name]
        .replace(/<svg[^>]*viewBox="([^"]+)"[^>]*>/, `<symbol id="i-${name}" viewBox="$1">`)
        .replace('</svg>', '</symbol>');
    })
    .join('');
}

// Pages

const movedScript = transformSync(readText('src/moved.js'), {
  minify: true,
  define: { OLD_HOST: JSON.stringify(site.oldHost), SITE_URL: JSON.stringify(site.url) },
}).code.trim();
const themeScript = transformSync(readText('src/theme.js'), { minify: true }).code.trim();
const jsonLd = (data) => JSON.stringify(data).replaceAll('<', '\\u003c');

function page({
  path,
  title,
  description,
  body,
  script,
  topic,
  schema,
  bodyIcons,
  noindex,
  styles,
  ogType = 'website',
}) {
  const html = render('layout', {
    title: escapeHtml(title),
    description: escapeHtml(description),
    styles: styles ? `<link rel="stylesheet" href="/assets/${styles}-${version}.css">` : '',
    canonical: site.url + path,
    ogType,
    // The text to type is the first thing people see, so its font should not come late.
    preload: ['home', 'topic'].includes(script) ? MONO_PRELOAD : '',
    version,
    headScript: movedScript + themeScript,
    siteUrl: site.url,
    siteName: site.name,
    robots: noindex ? 'noindex' : 'index,follow,max-image-preview:large',
    schema: jsonLd({ '@context': 'https://schema.org', '@graph': schema }),
    bodyAttributes: topic === undefined ? '' : ` class="topic-page" data-topic="${topic}"`,
    sprite: sprite(body, bodyIcons),
    body,
    script: script ? `<script type="module" src="/assets/${script}-${version}.js"></script>` : '',
  });
  const file = join(DIST, path.endsWith('/') ? `${path}index.html` : path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${html}\n`);
}

const topicGrid = (skip) => {
  const cards = pageTopics.map(({ id, page: { slug, linkText, linkNote } }, index) => {
    if (id === skip) return '';
    const colour = CARD_COLOURS[index % CARD_COLOURS.length];
    return `<a class="sketch-card" style="--c:${colour}" href="/${slug}/"><b>${linkText}</b><span>${linkNote}</span></a>`;
  });
  return `<div class="topic-grid">${cards.join('\n')}</div>`;
};

const paragraphs = (items) => items.map((item) => `<p>${item}</p>`).join('\n');
const crumb = (position, name, item) => ({ '@type': 'ListItem', position, name, item });
const GUIDE_PATH = '/how-to-type-code-faster/';
const websiteId = `${site.url}/#site`;
const webPage = (name, path) => ({
  '@type': 'WebPage',
  name,
  url: site.url + path,
  inLanguage: 'en',
});

async function buildHome() {
  const { people, wanted } = JSON.parse(readText('content/contributors.json'));
  const rows = dealRows(await loadPeople(site.repo, people, DIST), wanted);
  const logo = `${site.url}/apple-touch-icon.png`;
  page({
    path: '/',
    title: site.defaultTitle,
    description: site.defaultDescription,
    body: render('home', {
      topicGrid: topicGrid(),
      topicCount: topics.length,
      repoUrl,
      people: renderRows(rows, repoUrl),
    }),
    bodyIcons: [...sections, ...topics].map((item) => item.icon).concat(OPTION_ICONS),
    script: 'home',
    schema: [
      { '@type': 'Organization', name: site.name, url: `${site.url}/`, logo },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: `${site.url}/`,
        name: site.name,
        alternateName: site.otherNames,
        inLanguage: 'en',
      },
      {
        '@type': 'WebApplication',
        name: site.name,
        url: `${site.url}/`,
        description: site.defaultDescription,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      },
    ],
  });
}

function buildTopic(topic) {
  const { slug, linkText, title, heading, description, intro, tips, questions } = topic.page;
  const path = `/${slug}/`;
  const reference = referenceFor(topic);
  page({
    path,
    title,
    description,
    topic: topic.id,
    script: 'topic',
    bodyIcons: OPTION_ICONS,
    body: render('topic', {
      heading: escapeHtml(heading),
      breadcrumb: escapeHtml(linkText),
      description: escapeHtml(description),
      intro: paragraphs(intro),
      tips: tips.map((tip) => `<li>${tip}</li>`).join('\n'),
      reference: reference && `<div class="prose">${reference}</div>`,
      questions: questions
        .map(
          ({ question, answer }) => `<h3>${escapeHtml(question)}</h3><p>${escapeHtml(answer)}</p>`,
        )
        .join('\n'),
      topicGrid: topicGrid(topic.id),
    }),
    schema: [
      { ...webPage(title, path), description, isPartOf: { '@id': websiteId } },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [crumb(1, site.name, `${site.url}/`), crumb(2, heading, site.url + path)],
      },
    ],
  });
}

function buildGuide() {
  const path = GUIDE_PATH;
  const heading = 'How to type code faster';
  const title = 'How to Type Code Faster: Symbols, Fingers, Daily Plan';
  const description =
    'Learn to type code faster: which symbols come up most, the right finger for each one, six habits that help and a ten minute daily plan for programmers.';
  const languages = sections.find(({ id }) => id === 'code').topics;
  const lines = languages.flatMap((topic) => topic.lines);
  page({
    path,
    title,
    description,
    topic: '',
    ogType: 'article',
    body: render('guide', {
      heading,
      snippetCount: lines.length,
      languageCount: languages.length - 1, // the terminal is not a language
      symbolTable: symbolTable(lines),
      topicGrid: topicGrid(),
    }),
    schema: [
      {
        '@type': 'Article',
        headline: heading,
        description,
        url: site.url + path,
        image: `${site.url}/assets/og.png`,
        inLanguage: 'en',
        datePublished: '2026-12-28',
        author: { '@type': 'Organization', name: site.name, url: `${site.url}/` },
        publisher: { '@type': 'Organization', name: site.name, url: `${site.url}/` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [crumb(1, site.name, `${site.url}/`), crumb(2, heading, site.url + path)],
      },
    ],
  });
}

function buildAbout() {
  const title = 'About CurlyKeys and Your Privacy';
  page({
    path: '/about/',
    title,
    description:
      'Who CurlyKeys is for, how scores are worked out and what is stored. Signing in is optional and there are no tracking scripts.',
    body: render('about'),
    topic: '',
    schema: [webPage(title, '/about/')],
  });
}

function buildDashboard() {
  const title = 'My dashboard | CurlyKeys';
  page({
    path: '/dashboard/',
    title,
    description: 'Your level, rank, personal bests and activity on CurlyKeys.',
    body: render('dashboard', { repoUrl }),
    script: 'account',
    bodyIcons: ['github-logo', 'google-logo'],
    styles: 'dashboard',
    noindex: true, // personal page, nothing for search visitors
    schema: [webPage(title, '/dashboard/')],
  });
}

function buildNotFound() {
  page({
    path: '/404.html',
    title: 'Page not found | CurlyKeys',
    description: 'This page does not exist.',
    body: render('404', { topicGrid: topicGrid() }),
    topic: '',
    noindex: true,
    schema: [webPage('Page not found', '/404.html')],
  });
}

// Assets

let version;

/**
 * Puts a hash of the styles and scripts in their names. A browser that has an old page open
 * or in its cache then never mixes old and new files.
 */
function addVersion() {
  const names = ['site.css', 'dashboard.css', ...ENTRIES.map((entry) => `${entry}.js`)];
  const hash = createHash('sha256');
  for (const name of names) hash.update(readFileSync(join(DIST, 'assets', name)));
  version = hash.digest('hex').slice(0, 10);
  for (const name of names) {
    const versioned = name.replace('.', `-${version}.`);
    renameSync(join(DIST, 'assets', name), join(DIST, 'assets', versioned));
  }
}

/** One file per kind of page, so a page needs a single request for its script. */
function buildScripts() {
  buildSync({
    entryPoints: ENTRIES.map((entry) => join(WORK, `js/${entry}.js`)),
    outdir: join(DIST, 'assets'),
    bundle: true,
    format: 'esm',
    target: 'es2022',
    charset: 'utf8',
    minify: true,
  });
}

function buildAssets() {
  cpSync(join(ROOT, 'public'), DIST, { recursive: true });
  cpSync(join(ROOT, 'src/js'), join(WORK, 'js'), { recursive: true });

  const styles = STYLES.map((name) => readText('src/css', `${name}.css`));
  if (existsSync(LICENSED_FONT)) {
    cpSync(LICENSED_FONT, join(DIST, 'assets/fonts', basename(LICENSED_FONT)));
    styles.push(readText('src/css/licensed-font.css'));
    console.log('Using Tomato Grotesk for headings');
  }
  writeFileSync(join(DIST, 'assets/site.css'), styles.join('\n'));

  cpSync(join(ROOT, 'src/css/dashboard.css'), join(DIST, 'assets/dashboard.css'));

  const forBrowser = sections.map((section) => ({
    ...section,
    topics: section.topics.map(({ page: _page, order: _order, ...topic }) => topic),
  }));
  const { url = '', publishableKey: key = '' } = site.supabase ?? {};
  const data = { sections: forBrowser, symbols, cloud: { url, key } };
  writeFileSync(
    join(WORK, 'js/content.js'),
    Object.entries(data)
      .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};\n`)
      .join(''),
  );

  const vendor = join(ROOT, 'node_modules/@supabase/supabase-js');
  cpSync(join(vendor, 'dist/umd/supabase.js'), join(DIST, 'assets/vendor/supabase.js'));
  cpSync(join(vendor, 'LICENSE'), join(DIST, 'assets/vendor/supabase-LICENSE.txt'));
}

function buildSitemap() {
  const paths = ['/', ...pageTopics.map((topic) => `/${topic.page.slug}/`), GUIDE_PATH, '/about/'];
  const urls = paths.map((path) => `  <url><loc>${site.url}${path}</loc></url>`).join('\n');
  writeFileSync(
    join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
  writeFileSync(
    join(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`,
  );
}

rmSync(DIST, { recursive: true, force: true });
rmSync(WORK, { recursive: true, force: true });
buildAssets();
buildScripts();
addVersion();
await buildHome();
pageTopics.forEach(buildTopic);
buildGuide();
buildAbout();
buildDashboard();
buildNotFound();
buildSitemap();
console.log(`Built ${pageTopics.length + 5} pages in dist/`);
