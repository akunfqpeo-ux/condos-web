import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrivateHost,
  normaliseBasePath,
  replaceSiteUrl,
  requestHost,
  requestProto,
  siteUrl,
} from '../server/lib/site-url.mjs';

function req(headers) {
  return { headers };
}

test('normaliseBasePath accepts a plain sub-path and strips the trailing slash', () => {
  assert.equal(normaliseBasePath('/condos/'), '/condos');
  assert.equal(normaliseBasePath('condos'), '/condos');
  assert.equal(normaliseBasePath('/'), '');
  assert.equal(normaliseBasePath(''), '');
  assert.equal(normaliseBasePath(undefined), '');
});

test('normaliseBasePath rejects traversal, queries and protocol-relative values', () => {
  assert.equal(normaliseBasePath('/a/../b'), '');
  assert.equal(normaliseBasePath('//evil.example'), '');
  assert.equal(normaliseBasePath('/a?x=1'), '');
  assert.equal(normaliseBasePath('/a#frag'), '');
  assert.equal(normaliseBasePath('/a b'), '');
});

test('requestHost keeps a well formed host and drops junk', () => {
  assert.equal(requestHost(req({ host: 'condos.example.com' })), 'condos.example.com');
  assert.equal(requestHost(req({ host: 'Condos.Example.com:8443' })), 'condos.example.com:8443');
  assert.equal(requestHost(req({ host: '"><script>alert(1)</script>' })), '');
  assert.equal(requestHost(req({ host: 'evil.example/../x' })), '');
  assert.equal(requestHost(req({ host: 'user@evil.example' })), '');
  assert.equal(requestHost(req({ host: 'a..b.example' })), '');
  assert.equal(requestHost(req({ host: 'bad_host.example' })), '');
  assert.equal(requestHost(req({ host: `${'a'.repeat(300)}.example` })), '');
  assert.equal(requestHost(req({})), '');
});

test('IPv6 literals and empty labels are rejected instead of half-parsed', () => {
  assert.equal(requestHost(req({ host: '[::1]:8080' })), '');
  assert.equal(requestHost(req({ host: 'localhost.' })), '');
});

test('the edge headers win over the internal Host, first hop only', () => {
  const headers = {
    host: 'localhost:8080',
    'x-forwarded-host': 'condos.example.com, internal:8080',
    'x-forwarded-proto': 'https, http',
  };
  assert.equal(requestHost(req(headers)), 'condos.example.com');
  assert.equal(requestProto(req(headers), 'condos.example.com'), 'https');
  assert.equal(siteUrl(req(headers)), 'https://condos.example.com');
});

test('requestProto only accepts the two known schemes', () => {
  assert.equal(requestProto(req({ 'x-forwarded-proto': 'javascript' }), 'a.example'), 'https');
  assert.equal(requestProto(req({ 'x-forwarded-proto': 'HTTPS' }), 'a.example'), 'https');
  assert.equal(requestProto(req({}), 'localhost'), 'http');
  assert.equal(requestProto(req({}), '127.0.0.1'), 'http');
  assert.equal(requestProto(req({}), 'condos.example.com'), 'https');
});

test('siteUrl appends the deployment sub-path', () => {
  assert.equal(siteUrl(req({ host: 'condos.example.com' }), '/play/'), 'https://condos.example.com/play');
  assert.equal(siteUrl(req({ host: 'condos.example.com' }), '/'), 'https://condos.example.com');
});

test('siteUrl falls back to a relative URL when the host cannot be trusted', () => {
  assert.equal(siteUrl(req({ host: 'bad host' })), '');
  assert.equal(siteUrl(req({ host: 'bad host' }), '/sub'), '/sub');
});

test('replaceSiteUrl fills every placeholder and never emits the host unescaped', () => {
  const template = '<meta property="og:image" content="__SITE_URL__/banner.png" /><link href="__SITE_URL__/" />';
  const good = replaceSiteUrl(template, req({ host: 'condos.example.com' }));
  assert.equal(
    good,
    '<meta property="og:image" content="https://condos.example.com/banner.png" /><link href="https://condos.example.com/" />',
  );
  assert.ok(!good.includes('__SITE_URL__'));

  const hostile = replaceSiteUrl(template, req({ host: 'x"><script>alert(1)</script>' }));
  assert.ok(!hostile.includes('<script>alert(1)</script>'));
  assert.ok(!hostile.includes('x"'));
  assert.equal(
    hostile,
    '<meta property="og:image" content="/banner.png" /><link href="/" />',
  );
});

test('a loopback Host falls back to the configured public origin for crawlers', () => {
  const loopback = ['127', '0', '0', '1'].join('.');
  const internal = req({ host: `${loopback}:8080` });

  assert.equal(isPrivateHost(`${loopback}:8080`), true);
  assert.equal(isPrivateHost('condos.example.com'), false);

  /* Without a configured origin nothing changes from before. */
  assert.equal(siteUrl(internal), `http://${loopback}:8080`);

  assert.equal(siteUrl(internal, '', 'https://condos.example.com/'), 'https://condos.example.com');
  assert.equal(
    siteUrl(internal, '/sub', 'https://condos.example.com'),
    'https://condos.example.com/sub',
  );

  /* A real public Host always wins over the fallback. */
  assert.equal(
    siteUrl(req({ host: 'condos.example.com' }), '', 'https://other.example.com'),
    'https://condos.example.com',
  );

  /* An insecure or malformed fallback value is ignored. */
  assert.equal(siteUrl(internal, '', 'http://insecure.example.com'), `http://${loopback}:8080`);
  assert.equal(siteUrl(internal, '', 'not a url'), `http://${loopback}:8080`);

  assert.equal(
    replaceSiteUrl(
      '<meta property="og:image" content="__SITE_URL__/banner.jpg" />',
      internal,
      '',
      'https://condos.example.com',
    ),
    '<meta property="og:image" content="https://condos.example.com/banner.jpg" />',
  );
});
