import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

// These read the finished site, so run `npm run build` first. `npm run check` does both.
const DIST = join(import.meta.dirname, '../dist');
const { url: SITE } = JSON.parse(
  readFileSync(join(import.meta.dirname, '../site.config.json'), 'utf8'),
);

const files = existsSync(DIST)
  ? readdirSync(DIST, { recursive: true }).filter((file) => file.endsWith('.html'))
  : [];
const find = (html, pattern) => html.match(pattern)?.[1];
const pages = files.map((file) => {
  const html = readFileSync(join(DIST, file), 'utf8');
  return {
    path: `/${file.replace(/index\.html$/, '')}`,
    html,
    title: find(html, /<title>([^<]+)</),
    description: find(html, /name="description" content="([^"]+)"/),
    canonical: find(html, /rel="canonical" href="([^"]+)"/),
    hidden: html.includes('content="noindex"'),
    links: [...html.matchAll(/<a\b[^>]*href="(\/[^"]*)"/g)].map(
      (match) => match[1].split(/[#?]/)[0],
    ),
  };
});
const listed = pages.filter((page) => !page.hidden);
const options = { skip: !pages.length && 'dist/ is missing' };

test('every page in search has one heading, a canonical address and its own text', options, () => {
  for (const { path, html, title, description, canonical } of listed) {
    assert.equal(html.match(/<h1\b/g)?.length, 1, `${path} needs exactly one h1`);
    assert.equal(canonical, SITE + path);
    assert.ok(title.length <= 60, `Title of ${path} has ${title.length} characters`);
    assert.ok(description.length >= 110 && description.length <= 160, `Description of ${path}`);
  }
  for (const field of ['title', 'description']) {
    assert.equal(new Set(listed.map((page) => page[field])).size, listed.length, field);
  }
});

test('links inside the site go somewhere', options, () => {
  for (const { path, links } of pages) {
    for (const link of links) {
      const file = join(DIST, link.endsWith('/') ? `${link}index.html` : link);
      assert.ok(existsSync(file), `${path} links to ${link}`);
    }
  }
});

test('the home page links to every page in search', options, () => {
  const { links } = pages.find((page) => page.path === '/');
  for (const { path } of listed) assert.ok(links.includes(path), `No link to ${path}`);
});

test('the sitemap lists the pages in search and nothing else', options, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const inSitemap = [...sitemap.matchAll(/<loc>([^<]+)</g)].map((match) => match[1]);
  assert.deepEqual(inSitemap.sort(), listed.map((page) => SITE + page.path).sort());
  assert.ok(readFileSync(join(DIST, 'robots.txt'), 'utf8').includes(`${SITE}/sitemap.xml`));
});

test('structured data is valid JSON', options, () => {
  for (const { html } of pages) {
    const data = JSON.parse(find(html, /ld\+json">(.+?)<\/script>/s));
    assert.ok(data['@graph'].every((item) => item['@type']));
  }
});

test('only the old address is kept out of search results', () => {
  const { oldHost } = JSON.parse(readFileSync('site.config.json', 'utf8'));
  const headers = readFileSync(join(DIST, '_headers'), 'utf8');
  assert.equal(headers.match(/noindex/g).length, 1);
  assert.ok(headers.includes(`https://${oldHost}/*\n  X-Robots-Tag: noindex`));
});
