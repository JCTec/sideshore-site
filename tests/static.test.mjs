/**
 * Static checks that run without a browser (node --test).
 *
 *  - The build output (_site/) contains only the public files and ships _headers
 *    with the site's security headers; no GitHub Pages leftovers.
 *  - Inline scripts parse (acorn, ES2020 scripts).
 *  - No links to the old GitHub Pages address.
 *  - Every local file the pages reference exists in the build.
 *  - og:image is absolute on https://sideshore.org/ and exists.
 *  - Every <img> has alt, width and height.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '_site');
const ORIGIN = 'https://sideshore.org/';

/** Every HTML page the site ships, relative to _site/. */
const PAGES = ['index.html', 'privacy/index.html', 'support/index.html'];
const sources = {};

before(() => {
  execFileSync(process.execPath, [join(root, 'scripts/build.mjs')], { stdio: 'ignore' });
  for (const page of PAGES) { sources[page] = readFileSync(join(out, page), 'utf8'); }
});

test('The build contains only the public files', () => {
  assert.deepEqual(readdirSync(out).sort(), ['_headers', 'assets', 'index.html', 'privacy', 'support']);
  for (const leftover of ['CNAME', '.nojekyll', 'README.md', 'package.json', 'node_modules', 'tests', '.github']) {
    assert.ok(!existsSync(join(out, leftover)), `${leftover} must not be published`);
  }
});

test('The build ships _headers with the security headers', () => {
  const headers = readFileSync(join(out, '_headers'), 'utf8');
  assert.match(headers, /^\/\*$/m, '_headers applies to every path');
  for (const line of [
    "Content-Security-Policy: frame-ancestors 'none'",
    'X-Frame-Options: DENY',
    'X-Content-Type-Options: nosniff',
    'Referrer-Policy: no-referrer',
    'Strict-Transport-Security: max-age=31536000; includeSubDomains'
  ]) {
    assert.ok(headers.includes(line), `missing: ${line}`);
  }
});

test('Inline scripts parse as ES2020 scripts', () => {
  for (const page of PAGES) {
    const scripts = [...sources[page].matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    scripts.forEach((code, index) => {
      assert.doesNotThrow(
        () => acorn.parse(code, { ecmaVersion: 2020, sourceType: 'script' }),
        `${page} inline script ${index + 1} must parse`
      );
    });
  }
});

for (const page of PAGES) {
  test(`${page}: no links to the old GitHub Pages address`, () => {
    assert.ok(!/github\.io|\/sideshore-site\//.test(sources[page]));
  });

  test(`${page}: every local href/src exists in the build`, () => {
    const refs = [...sources[page].matchAll(/\b(?:href|src)="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((ref) => !/^(?:[a-z]+:|#|\/\/)/i.test(ref));
    assert.ok(refs.length > 0);
    for (const ref of refs) {
      const path = ref.split(/[?#]/)[0];
      let target = resolve(dirname(join(out, page)), path);
      if (path.endsWith('/') || path === '..') { target = join(target, 'index.html'); }
      assert.ok(target.startsWith(out + sep), `${page}: ${ref} leaves the site root`);
      assert.ok(existsSync(target), `${page}: missing ${ref}`);
    }
  });

  test(`${page}: og:image is absolute on ${ORIGIN} and exists`, () => {
    for (const match of sources[page].matchAll(/<meta property="og:image" content="([^"]+)">/g)) {
      assert.ok(match[1].startsWith(ORIGIN), `og:image must start with ${ORIGIN}`);
      assert.ok(existsSync(join(out, match[1].slice(ORIGIN.length))), `missing ${match[1]}`);
    }
  });

  test(`${page}: every <img> has alt, width and height`, () => {
    for (const [tag] of sources[page].matchAll(/<img\b[^>]*>/g)) {
      for (const attribute of ['alt', 'width', 'height']) {
        assert.match(tag, new RegExp(`\\s${attribute}="`), `${tag} needs ${attribute}`);
      }
    }
  });
}
