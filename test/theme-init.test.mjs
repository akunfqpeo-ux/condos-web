import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SOURCE = readFileSync(new URL('../public/theme-init.js', import.meta.url), 'utf8');

function makeNode(attributes) {
  const map = new Map(Object.entries(attributes));
  return {
    getAttribute: (name) => (map.has(name) ? map.get(name) : null),
    setAttribute: (name, value) => map.set(name, String(value)),
    hasAttribute: (name) => map.has(name),
    attrs: map,
  };
}

function run({ origin, scriptSrc, storedPrefs }) {
  const metaImage = makeNode({ content: '__SITE_URL__/banner.png' });
  const metaUrl = makeNode({ content: '__SITE_URL__/' });
  const linkCanonical = makeNode({ href: '__SITE_URL__/' });
  const unrelated = makeNode({ content: 'Condos' });
  const nodes = [metaImage, metaUrl, linkCanonical, unrelated];

  const classes = [];
  const sandbox = {
    window: {
      location: { origin },
      localStorage: {
        getItem: () => (storedPrefs === undefined ? null : storedPrefs),
      },
    },
    document: {
      currentScript: scriptSrc === undefined ? null : { src: scriptSrc },
      documentElement: {
        classList: { add: (name) => classes.push(name) },
        dataset: {},
      },
      querySelector: () => null,
      querySelectorAll: (selector) => {
        assert.match(selector, /__SITE_URL__/);
        return nodes.filter(
          (node) =>
            (node.attrs.has('content') && node.attrs.get('content').includes('__SITE_URL__')) ||
            (node.attrs.has('href') && node.attrs.get('href').includes('__SITE_URL__')),
        );
      },
    },
  };

  vm.runInNewContext(SOURCE, sandbox, { filename: 'theme-init.js' });

  return { metaImage, metaUrl, linkCanonical, unrelated, classes, dataset: sandbox.document.documentElement.dataset };
}

test('theme-init fills the placeholder with the page origin', () => {
  const result = run({ origin: 'https://condos.example', scriptSrc: 'https://condos.example/theme-init.js' });

  assert.equal(result.metaImage.getAttribute('content'), 'https://condos.example/banner.png');
  assert.equal(result.metaUrl.getAttribute('content'), 'https://condos.example/');
  assert.equal(result.linkCanonical.getAttribute('href'), 'https://condos.example/');
  assert.equal(result.unrelated.getAttribute('content'), 'Condos');
});

test('theme-init keeps the deployment sub-path from its own script URL', () => {
  const result = run({
    origin: 'https://condos.example',
    scriptSrc: 'https://condos.example/sub/theme-init.js',
  });

  assert.equal(result.metaImage.getAttribute('content'), 'https://condos.example/sub/banner.png');
});

test('theme-init ignores a foreign script origin and never echoes it into metadata', () => {
  const result = run({
    origin: 'https://condos.example',
    scriptSrc: 'https://cdn.attacker.example/theme-init.js',
  });

  assert.equal(result.metaImage.getAttribute('content'), 'https://condos.example/banner.png');
});

test('theme-init repairs metadata even when no currentScript is exposed', () => {
  const result = run({ origin: 'https://condos.example', scriptSrc: undefined });

  assert.equal(result.metaImage.getAttribute('content'), 'https://condos.example/banner.png');
});

test('theme-init still applies the light palette and survives broken storage', () => {
  const light = run({ origin: 'https://condos.example', scriptSrc: null, storedPrefs: JSON.stringify({ theme: 'light' }) });
  assert.deepEqual(light.classes, ['light']);

  const broken = run({ origin: 'https://condos.example', scriptSrc: null, storedPrefs: '{not json' });
  assert.deepEqual(broken.classes, []);
});
