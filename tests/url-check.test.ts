import { describe, expect, it, vi } from 'vitest';
import { checkAvailability, parsePublicUrl } from '../apps/server/url-check';

const url = parsePublicUrl('https://example.com/docs');
const signal = new AbortController().signal;

describe('public URL checks', () => {
  it.each([
    [200, 'reachable'],
    [204, 'reachable'],
    [404, 'missing'],
    [410, 'missing'],
    [401, 'blocked'],
    [403, 'blocked'],
    [429, 'blocked'],
    [503, 'unknown'],
  ])('classifies HTTP %s as %s', async (status, state) => {
    await expect(
      checkAvailability(url, signal, async () => ({ status })),
    ).resolves.toMatchObject({ status, state });
  });
  it('falls back to GET when a server rejects HEAD, then verifies the redirect target', async () => {
    const probe = vi
      .fn()
      .mockResolvedValueOnce({ status: 405 })
      .mockResolvedValueOnce({ status: 302, location: '/new' })
      .mockResolvedValueOnce({ status: 200 });
    await expect(checkAvailability(url, signal, probe)).resolves.toMatchObject({
      state: 'reachable',
      url: 'https://example.com/new',
    });
    expect(
      probe.mock.calls.map(([target, method]) => [target.pathname, method]),
    ).toEqual([
      ['/docs', 'HEAD'],
      ['/docs', 'GET'],
      ['/new', 'HEAD'],
    ]);
  });
  it.each([
    'http://localhost/path',
    'http://127.0.0.1/',
    'http://[::1]/',
    'https://example.com:8443/',
    'https://user@example.com',
    'file:///tmp/text',
  ])('rejects unsupported destination %s', (value) => {
    expect(() => parsePublicUrl(value)).toThrow();
  });
});
