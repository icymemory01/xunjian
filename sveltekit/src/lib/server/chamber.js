import dns from 'node:dns/promises';
import net from 'node:net';

const SOURCE_LIMIT = 2.5 * 1024 * 1024;

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}

function isPrivateIp(ip) {
  if (!ip) return true;
  const lower = String(ip).toLowerCase();
  if (net.isIPv4(lower)) return isPrivateIpv4(lower);
  if (net.isIPv6(lower)) {
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('::ffff:')) return isPrivateIpv4(lower.slice(7));
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true;
    if (lower.startsWith('ff')) return true;
    return false;
  }
  return true;
}

async function assertPublicUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error('链接格式无效。'); }
  if (!/^https?:$/.test(url.protocol)) throw new Error('仅支持 http / https 链接。');
  const hostname = url.hostname.toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) throw new Error('不支持访问本机或内网地址。');
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error('不支持访问本机或内网地址。');
    return url;
  }
  let addresses;
  try { addresses = await dns.lookup(hostname, { all: true, verbatim: false }); }
  catch { throw new Error('域名解析失败：' + hostname); }
  if (!addresses.length || addresses.some((item) => isPrivateIp(item.address))) throw new Error('不支持访问本机或内网地址。');
  return url;
}

async function fetchPublicHtml(rawUrl) {
  let current = rawUrl;
  for (let redirects = 0; redirects <= 5; redirects += 1) {
    const url = await assertPublicUrl(current);
    const response = await fetch(url.toString(), {
      redirect: 'manual', signal: AbortSignal.timeout(15000),
      headers: { 'User-Agent': 'XunjianDemoBot/0.1 (local demo; contact: operator)', Accept: 'text/html,application/xhtml+xml' }
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) throw new Error('来源页面发生跳转，但未提供跳转地址。');
      current = new URL(location, url).toString();
      continue;
    }
    if (!response.ok) throw new Error('来源页面返回 HTTP ' + response.status);
    const contentType = response.headers.get('content-type') || '';
    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) throw new Error('暂只支持解析 HTML 公告页面（不支持 PDF / 图片等格式）。');
    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > SOURCE_LIMIT) throw new Error('来源页面过大，已中止读取。');
    const chunks = [];
    let total = 0;
    const reader = response.body.getReader();
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.length;
      if (total > SOURCE_LIMIT) { await reader.cancel(); throw new Error('来源页面过大，已中止读取。'); }
      chunks.push(Buffer.from(part.value));
    }
    return { buffer: Buffer.concat(chunks), contentType, finalUrl: response.url || url.toString() };
  }
  throw new Error('来源页面跳转次数过多。');
}

function decodeHtmlBuffer(buffer, contentType) {
  const head = buffer.slice(0, 8192).toString('latin1');
  const headerCharset = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType || '');
  const metaCharset = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head) || /<meta[^>]+content\s*=\s*["'][^"']*charset\s*=\s*([\w-]+)/i.exec(head);
  const label = (headerCharset && headerCharset[1]) || (metaCharset && metaCharset[1]) || 'utf-8';
  try { return new TextDecoder(label).decode(buffer); } catch { return buffer.toString('utf8'); }
}

function decodeHtmlEntities(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', mdash: '—', ndash: '–', hellip: '…', middot: '·', copy: '©', reg: '®', trade: '™' };
  return String(text || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => { try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ''; } })
    .replace(/&#(\d+);/g, (_, num) => { try { return String.fromCodePoint(parseInt(num, 10)); } catch { return ''; } })
    .replace(/&([a-z]+);/gi, (match, name) => named[name.toLowerCase()] || match);
}

function stripHtmlToText(html) {
  return decodeHtmlEntities(String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function extractMeta(html, names) {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp('<meta[^>]+(?:name|property)=["\']' + escaped + '["\'][^>]+content=["\']([^"\']+)["\']', 'i').exec(html);
    if (match) return decodeHtmlEntities(match[1]).trim();
    const reverse = new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:name|property)=["\']' + escaped + '["\']', 'i').exec(html);
    if (reverse) return decodeHtmlEntities(reverse[1]).trim();
  }
  return '';
}

function normalizeDate(value) {
  if (!value) return '';
  const iso = /(20\d{2})[年\-/.]\s*(\d{1,2})[月\-/.]\s*(\d{1,2})/.exec(String(value));
  if (!iso) return '';
  return iso[1] + '-' + String(iso[2]).padStart(2, '0') + '-' + String(iso[3]).padStart(2, '0');
}

export function parseChamberHtml(html, finalUrl) {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const title = decodeHtmlEntities(titleMatch ? titleMatch[1] : '').replace(/\s+/g, ' ').trim() || (h1Match ? stripHtmlToText(h1Match[1]) : '') || extractMeta(html, ['og:title', 'twitter:title']);
  if (!title) throw new Error('未能从页面中识别公告标题。');
  const publisher = extractMeta(html, ['og:site_name', 'SiteName', 'application-name']) || new URL(finalUrl).hostname;
  const metaDate = extractMeta(html, ['article:published_time', 'publishdate', 'PubDate', 'pubdate', 'datePublished', 'date']);
  const articleMatch = /<article[\s\S]*?<\/article>/i.exec(html);
  const contentMatch = articleMatch || /<div[^>]+(?:class|id)=["'][^"']*(?:content|article|detail|news|zw)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i.exec(html);
  const bodyHtml = contentMatch ? (articleMatch ? articleMatch[0] : contentMatch[1]) : html;
  const text = stripHtmlToText(bodyHtml);
  return { url: finalUrl, title, publisher, date: normalizeDate(metaDate) || normalizeDate(text), excerpt: text.length >= 80 ? text.slice(0, 1800) : '', textLength: text.length };
}

export async function fetchChamberPreview(url) {
  const fetched = await fetchPublicHtml(url);
  const html = decodeHtmlBuffer(fetched.buffer, fetched.contentType);
  const parsed = parseChamberHtml(html, fetched.finalUrl);
  return { url, finalUrl: fetched.finalUrl, ...parsed };
}
