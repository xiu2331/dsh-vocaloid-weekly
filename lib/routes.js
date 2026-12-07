/**
 * 中V周刊 —— Web GUI 的 HTTP 路由。
 *
 * 客户端半用**文档相对路径** `fetch('api/dsh-vocaloid-weekly/...')` 调这里
 * （GUI 用 `<base href="./">`，根绝对路径会在子路径部署下逃出前缀）。
 * 注册时相反，必须是带前导斜杠的绝对路径。
 *
 * 安全：所有路由都过 `authorize` —— 优先委托官方 `connection.requestRejection()`
 * （Host/Origin 检查 + 浏览器会话鉴权），取不到服务时退回纯回环判定。
 *
 * @module dsh-vocaloid-weekly/routes
 */

const ROUTE_PREFIX = '/api/dsh-vocaloid-weekly';

/** 插件自有的可预期错误；其它异常一律按 500 处理，不把上游细节泄给页面。 */
export class UpstreamError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'UpstreamError';
    this.code = code;
  }
}

/** 只有本机页面能调这些路由。 */
export function isLoopbackRequest(req) {
  const address = req.socket?.remoteAddress ?? '';
  const loopback =
    address === '::1' || address.startsWith('127.') || address.startsWith('::ffff:127.');
  if (!loopback) return false;

  let hostname;
  try {
    hostname = new URL(`http://${req.headers.host ?? ''}`).hostname;
  } catch {
    return false;
  }
  if (!(hostname === 'localhost' || hostname === '[::1]' || /^127\./.test(hostname))) return false;

  return req.headers['sec-fetch-site'] !== 'cross-site';
}

/**
 * 请求准入。
 *
 * 优先把判定交给官方 `connection.requestRejection()`，与官方 `/api` 同一套口径；
 * 取不到服务或它抛异常时回退到纯回环判定，宁可更严也不要因为鉴权服务故障打死面板。
 *
 * @param {() => object | undefined} getConnection 惰性取 connection 服务
 * @returns {(req: object) => 401 | 403 | undefined} undefined 表示放行
 */
export function createAuthorize(getConnection = () => undefined) {
  return function authorize(req) {
    let connection;
    try {
      connection = getConnection();
    } catch {
      connection = undefined;
    }

    if (!connection || typeof connection.requestRejection !== 'function') {
      return isLoopbackRequest(req) ? undefined : 403;
    }

    let rejection;
    try {
      rejection = connection.requestRejection({ headers: req.headers ?? {} });
    } catch {
      return isLoopbackRequest(req) ? undefined : 403;
    }

    if (rejection === undefined) return undefined;
    if (rejection === 401 || rejection === 403) return rejection;
    return isLoopbackRequest(req) ? undefined : 403;
  };
}

function writeJson(res, status, body) {
  const text = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(text);
}

function writeAdmissionRejection(res, rejection) {
  if (rejection === 401) {
    writeJson(res, 401, { error: { code: 'unauthorized', message: '需要已登录的浏览器会话' } });
    return;
  }
  writeJson(res, 403, { error: { code: 'forbidden', message: '只允许本机回环请求' } });
}

/**
 * 组装路由表。
 *
 * @param {object} upstream - `createUpstream()` 的产物
 * @param {object} [options]
 * @param {(req: object) => 401 | 403 | undefined} [options.authorize]
 * @returns {Array<{kind:'exact',path:string,handler:Function}>}
 */
export function createRoutes(upstream, options = {}) {
  const authorize = options.authorize ?? createAuthorize();

  /** 把处理函数包成 JSON 端点的 WebRoute：准入 → 方法校验 → 信封 → 错误归一。 */
  function endpoint(method, path, handle) {
    return {
      kind: 'exact',
      path: `${ROUTE_PREFIX}${path}`,
      handler: async (req, res) => {
        const rejection = authorize(req);
        if (rejection !== undefined) {
          writeAdmissionRejection(res, rejection);
          return;
        }
        if (req.method !== method) {
          res.setHeader('allow', method);
          writeJson(res, 405, { error: { code: 'method-not-allowed', message: `请用 ${method}` } });
          return;
        }
        try {
          const url = new URL(`http://localhost${req.url ?? '/'}`);
          const value = await handle(url, req);
          writeJson(res, 200, { ok: true, value });
        } catch (error) {
          const code = error instanceof UpstreamError ? error.code : 'internal';
          const status = code === 'internal' ? 500 : 502;
          // 500 只给一句无信息量的话；上游错误本身是安全的（HTTP 状态、超时），照原样给。
          const message =
            code === 'internal'
              ? '插件内部错误，请看 Host 日志'
              : String(error?.message ?? error);
          if (code === 'internal') {
            // 保留堆栈进日志，页面只看到那句话。
            console.error('[dsh-vocaloid-weekly]', error);
          }
          writeJson(res, status, { error: { code, message } });
        }
      },
    };
  }

  return [
    // 自检：不碰上游缓存，专门用来确认插件路由真的挂上了。
    endpoint('GET', '/health', () => ({
      plugin: 'dsh-vocaloid-weekly',
      serverTime: new Date().toISOString(),
    })),

    // 一期数据。?issue=745 指定期号，省略或 latest 取最新。
    endpoint('GET', '/snapshot', (url) => {
      const raw = url.searchParams.get('issue');
      let issue = 'latest';
      if (raw !== null && raw !== '' && raw !== 'latest') {
        const parsed = Number(raw);
        if (!Number.isInteger(parsed) || parsed <= 0) {
          throw new UpstreamError('bad-issue', `期号不合法：${raw}`);
        }
        issue = parsed;
      }
      // 往期一样要取上一期，否则切到过去某一期时整列涨跌全是"新上榜"，反而误导。
      return upstream.issue(issue, { withPrevious: true });
    }),

    // 手动刷新：丢掉 JSON 缓存，让下一次 /snapshot 重新回源。
    endpoint('POST', '/refresh', async () => {
      upstream.invalidate();
      return { refreshedAt: new Date().toISOString() };
    }),

    // 封面图代理：浏览器直连 B 站 CDN 会被防盗链拦，这里转一次。
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/cover`,
      handler: async (req, res) => {
        const rejection = authorize(req);
        if (rejection !== undefined) {
          writeAdmissionRejection(res, rejection);
          return;
        }
        if (req.method !== 'GET') {
          res.setHeader('allow', 'GET');
          writeJson(res, 405, { error: { code: 'method-not-allowed', message: '请用 GET' } });
          return;
        }
        try {
          const url = new URL(`http://localhost${req.url ?? '/'}`);
          const avid = url.searchParams.get('avid') ?? '';
          const value = await upstream.cover(avid);
          if (value === null) {
            res.statusCode = 404;
            res.end();
            return;
          }
          res.statusCode = 200;
          res.setHeader('content-type', value.contentType);
          // 封面按 av 号定位、内容基本不变，可以缓存一阵。
          res.setHeader('cache-control', 'private, max-age=21600');
          res.end(Buffer.from(value.bytes));
        } catch {
          res.statusCode = 502;
          res.end();
        }
      },
    },
  ];
}
