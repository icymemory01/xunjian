'use strict';

/* =========================================================
   阿里云短信服务（Dysmsapi 2017-05-25）
   - 不引入第三方 SDK，使用 Node 内置 fetch + crypto
   - 使用 ACS3-HMAC-SHA256 自签名（OpenAPI V3）
   ========================================================= */

const crypto = require('node:crypto');

const DEFAULT_ENDPOINT = 'https://dysmsapi.aliyuncs.com';
const API_VERSION = '2017-05-25';
const SIGNATURE_ALGORITHM = 'ACS3-HMAC-SHA256';

function percentEncode(value) {
  return encodeURIComponent(String(value))
    .replace(/\+/g, '%20')
    .replace(/\*/g, '%2A')
    .replace(/%7E/g, '~');
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hmacSha256Hex(secret, value) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function canonicalQueryString(query) {
  return Object.keys(query || {})
    .filter(function (key) { return query[key] !== undefined && query[key] !== null; })
    .sort()
    .map(function (key) {
      return percentEncode(key) + '=' + percentEncode(query[key]);
    })
    .join('&');
}

function signRpcRequest(options) {
  const method = String(options.method || 'POST').toUpperCase();
  const path = options.path || '/';
  const host = options.host;
  const payload = Buffer.isBuffer(options.payload) ? options.payload : Buffer.from(String(options.payload || ''), 'utf8');
  const payloadHash = sha256Hex(payload);
  const headers = Object.assign({}, options.headers || {});
  headers.host = host;
  headers['x-acs-content-sha256'] = payloadHash;
  if (options.date) headers['x-acs-date'] = options.date;
  if (options.nonce) headers['x-acs-signature-nonce'] = options.nonce;

  const normalized = {};
  Object.keys(headers).forEach(function (key) {
    normalized[key.toLowerCase()] = String(headers[key]).trim();
  });
  const signedHeaderNames = Object.keys(normalized)
    .filter(function (key) { return key === 'host' || key === 'content-type' || key.indexOf('x-acs-') === 0; })
    .sort();
  const canonicalHeaders = signedHeaderNames.map(function (key) {
    return key + ':' + normalized[key] + '\n';
  }).join('');
  const signedHeaders = signedHeaderNames.join(';');
  const queryString = options.queryString !== undefined
    ? options.queryString
    : canonicalQueryString(options.query || {});
  const canonicalRequest = [
    method,
    path,
    queryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');
  const stringToSign = SIGNATURE_ALGORITHM + '\n' + sha256Hex(canonicalRequest);
  const signature = hmacSha256Hex(options.accessKeySecret, stringToSign);
  const authorization = SIGNATURE_ALGORITHM +
    ' Credential=' + options.accessKeyId +
    ',SignedHeaders=' + signedHeaders +
    ',Signature=' + signature;

  return {
    authorization: authorization,
    headers: headers,
    payloadHash: payloadHash,
    canonicalRequest: canonicalRequest,
    stringToSign: stringToSign,
    signature: signature,
    signedHeaders: signedHeaders,
    queryString: queryString
  };
}

async function sendSms(options) {
  const accessKeyId = String(options.accessKeyId || '').trim();
  const accessKeySecret = String(options.accessKeySecret || '').trim();
  const signName = String(options.signName || '').trim();
  const templateCode = String(options.templateCode || '').trim();
  const phoneNumbers = String(options.phoneNumbers || '').trim();
  const endpoint = String(options.endpoint || DEFAULT_ENDPOINT).trim().replace(/\/+$/, '');

  if (!accessKeyId || !accessKeySecret) throw new Error('阿里云 AccessKey 未配置');
  if (!signName) throw new Error('阿里云短信签名未配置');
  if (!templateCode) throw new Error('阿里云短信模板未配置');
  if (!phoneNumbers) throw new Error('手机号不能为空');

  const endpointUrl = new URL(endpoint);
  const query = {
    PhoneNumbers: phoneNumbers,
    SignName: signName,
    TemplateCode: templateCode
  };
  if (options.templateParam !== undefined && options.templateParam !== null && options.templateParam !== '') {
    query.TemplateParam = typeof options.templateParam === 'string'
      ? options.templateParam
      : JSON.stringify(options.templateParam);
  }
  const date = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const nonce = crypto.randomBytes(16).toString('hex');
  const signed = signRpcRequest({
    method: 'POST',
    path: endpointUrl.pathname || '/',
    host: endpointUrl.host,
    query: query,
    headers: {
      'x-acs-action': 'SendSms',
      'x-acs-version': API_VERSION
    },
    date: date,
    nonce: nonce,
    accessKeyId: accessKeyId,
    accessKeySecret: accessKeySecret
  });

  const url = endpointUrl.origin + (endpointUrl.pathname || '/') + '?' + signed.queryString;
  const fetchImpl = options.fetchImpl || fetch;
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: Object.assign({}, signed.headers, {
        Authorization: signed.authorization,
        Accept: 'application/json'
      }),
      signal: AbortSignal.timeout(10000)
    });
  } catch (error) {
    const wrapped = new Error('阿里云短信请求失败: ' + (error && error.message ? error.message : 'network error'));
    wrapped.code = 'NETWORK_ERROR';
    throw wrapped;
  }

  const text = await response.text();
  let data = null;
  try { data = JSON.parse(text); } catch (error) { data = null; }
  if (!response.ok || !data || data.Code !== 'OK') {
    const failure = new Error(
      '阿里云短信发送失败: ' +
      ((data && (data.Code || data.Message)) || ('HTTP ' + response.status))
    );
    failure.code = data && data.Code ? data.Code : 'HTTP_' + response.status;
    failure.requestId = data && data.RequestId ? data.RequestId : null;
    failure.providerMessage = data && data.Message ? data.Message : null;
    throw failure;
  }
  return data;
}

module.exports = {
  percentEncode: percentEncode,
  sha256Hex: sha256Hex,
  hmacSha256Hex: hmacSha256Hex,
  canonicalQueryString: canonicalQueryString,
  signRpcRequest: signRpcRequest,
  sendSms: sendSms,
  DEFAULT_ENDPOINT: DEFAULT_ENDPOINT,
  API_VERSION: API_VERSION
};
