import { Resolver } from 'node:dns/promises';
import {
  request as httpRequest,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIPv4 } from 'node:net';
import { normalize } from '../../packages/core/index.ts';

const restricted = new BlockList();
// Allow public IPv4 addresses only. This also excludes IPv4-mapped IPv6 and NAT64.
for (const [network, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  restricted.addSubnet(network, bits);

type Availability = 'reachable' | 'missing' | 'blocked' | 'unknown';
export interface Result {
  state: Availability;
  status?: number;
  url: string;
  detail: string;
}
interface ResponseHead {
  status: number;
  location?: string;
}
type Probe = (
  url: URL,
  method: 'HEAD' | 'GET',
  signal: AbortSignal,
) => Promise<ResponseHead>;

export function parsePublicUrl(value: string): URL {
  const text = value.trim();
  if (
    text.length > 2000 ||
    !/^https?:\/\/[^/?#]+/i.test(text) ||
    /[\\\s]/u.test(text)
  )
    throw new Error('Enter a full public HTTP or HTTPS URL.');
  const url = new URL(text);
  if (url.username || url.password || url.port)
    throw new Error('Use a public URL without credentials or a custom port.');
  url.hostname = normalize(url.hostname);
  url.hash = '';
  return url;
}

async function probePublicPage(
  url: URL,
  method: 'HEAD' | 'GET',
  signal: AbortSignal,
): Promise<ResponseHead> {
  signal.throwIfAborted();
  const resolver = new Resolver({ timeout: 2000, tries: 1 });
  const abortDns = () => resolver.cancel();
  signal.addEventListener('abort', abortDns, { once: true });
  let addresses: string[];
  try {
    addresses = await resolver.resolve4(url.hostname);
  } finally {
    signal.removeEventListener('abort', abortDns);
  }
  if (
    !addresses.length ||
    addresses.some((ip) => !isIPv4(ip) || restricted.check(ip))
  ) {
    throw new Error(
      'The host does not resolve exclusively to public IPv4 addresses.',
    );
  }
  signal.throwIfAborted();

  return new Promise((resolve, reject) => {
    const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const outgoing = request(
      url,
      {
        method,
        signal,
        agent: false,
        family: 4,
        // Connect only to the address already validated while retaining the original hostname for TLS.
        lookup: (_hostname, _options, callback) =>
          callback(null, addresses[0], 4),
        headers: {
          'User-Agent': 'DorkForge URL check',
          ...(method === 'GET' ? { Range: 'bytes=0-0' } : {}),
        },
      },
      (response) => {
        resolve({
          status: response.statusCode ?? 0,
          location: response.headers.location,
        });
        response.destroy();
      },
    );
    outgoing.once('error', reject);
    outgoing.end();
  });
}

export async function checkAvailability(
  url: URL,
  signal: AbortSignal,
  probe: Probe = probePublicPage,
): Promise<Result> {
  let target = url;
  const seen = new Set<string>();
  for (let hop = 0; hop < 3; hop++) {
    if (seen.has(target.href))
      return {
        state: 'unknown',
        url: target.href,
        detail: 'The URL redirects in a loop.',
      };
    seen.add(target.href);
    let response = await probe(target, 'HEAD', signal);
    if (response.status === 405 || response.status === 501)
      response = await probe(target, 'GET', signal);
    const { status, location } = response;
    if ([301, 302, 303, 307, 308].includes(status) && location) {
      if (hop === 2) break;
      try {
        target = parsePublicUrl(new URL(location, target).href);
      } catch {
        return {
          state: 'unknown',
          status,
          url: target.href,
          detail: 'The redirect leaves the supported public URL scope.',
        };
      }
      continue;
    }
    const result = { status, url: target.href };
    if (status >= 200 && status < 300)
      return {
        ...result,
        state: 'reachable',
        detail: 'The server responded successfully.',
      };
    if (status === 404 || status === 410)
      return {
        ...result,
        state: 'missing',
        detail: 'The server reports that this page is unavailable.',
      };
    if ([401, 403, 429, 451].includes(status))
      return {
        ...result,
        state: 'blocked',
        detail: 'The server limited access to this check.',
      };
    return {
      ...result,
      state: 'unknown',
      detail: 'The HTTP response did not confirm that the page is reachable.',
    };
  }
  return {
    state: 'unknown',
    url: target.href,
    detail: 'The check reached its redirect limit.',
  };
}

function json(response: ServerResponse, status: number, data: object) {
  if (response.destroyed) return;
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(data));
}

let active = 0;

export function localUrlCheck(
  request: IncomingMessage,
  response: ServerResponse,
  next: () => void,
) {
  if (request.url !== '/api/url-check') return next();
  const host = request.headers.host ?? '';
  const address = request.socket.remoteAddress;
  const local =
    address === '127.0.0.1' ||
    address === '::1' ||
    address === '::ffff:127.0.0.1';
  if (
    !local ||
    !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host) ||
    (request.headers.origin !== 'http://' + host &&
      request.headers.origin !== 'https://' + host)
  ) {
    return json(response, 403, {
      error: 'URL checks are available from this local app.',
    });
  }
  if (
    request.method !== 'POST' ||
    request.headers['content-type'] !== 'application/json'
  )
    return json(response, 400, { error: 'Expected one URL.' });

  const chunks: Buffer[] = [];
  let size = 0;
  request.on('data', (chunk: Buffer) => {
    size += chunk.length;
    if (size <= 4096) chunks.push(chunk);
    else if (!response.headersSent)
      json(response, 413, { error: 'That URL is too long.' });
  });
  request.on('end', async () => {
    if (response.headersSent || response.destroyed) return;
    let url: URL;
    try {
      const body: unknown = JSON.parse(Buffer.concat(chunks).toString());
      if (
        !body ||
        typeof body !== 'object' ||
        !('url' in body) ||
        typeof body.url !== 'string'
      )
        throw new Error();
      url = parsePublicUrl(body.url);
    } catch {
      return json(response, 400, {
        error:
          'Enter a full public HTTP or HTTPS URL without credentials or a custom port.',
      });
    }
    if (active >= 4)
      return json(response, 503, {
        error: 'The checker is busy. Try again in a moment.',
      });
    active++;
    const controller = new AbortController();
    response.once('close', () => controller.abort());
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(6500),
    ]);
    try {
      json(response, 200, await checkAvailability(url, signal));
    } catch {
      json(response, 200, {
        state: 'unknown',
        url: url.href,
        detail: signal.aborted
          ? 'The check timed out.'
          : 'Could not connect to a public IPv4 address for this URL. DNS or TLS may have failed.',
      });
    } finally {
      active--;
    }
  });
}
