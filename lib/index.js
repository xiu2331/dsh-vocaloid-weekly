/**
 * 中V周刊（dsh-vocaloid-weekly）—— 宿主半入口。
 *
 * 本文件不 import 任何 `@deepseek-ai/*` 包：数据、路由、工具都是插件自管的。
 * 可选服务用 `ctx.inject([...], cb)` 声明，缺了它的 profile 里插件只是
 * 少一块能力，而不是抛错。
 *
 * @module dsh-vocaloid-weekly
 */

import { createUpstream } from './fetch.js';
import { createAuthorize, createRoutes } from './routes.js';
import { createTools } from './tools.js';

/** profile 的 cordis.patch.yml 未给 config 时的缺省值。 */
const DEFAULT_CONFIG = {
  upstream: 'https://www.evocalrank.com/data',
  cacheTtlMs: 600000,
  timeoutMs: 15000,
  historyLimit: 30,
};

/**
 * 插件入口。
 *
 * @param {object} ctx - Cordis 上下文。
 * @param {object} [config] - patch 行的 `config:` 对象。
 */
export function apply(ctx, config) {
  const resolved = { ...DEFAULT_CONFIG, ...(config ?? {}) };

  const upstream = createUpstream({
    upstream: resolved.upstream,
    cacheTtlMs: Number(resolved.cacheTtlMs) > 0 ? Number(resolved.cacheTtlMs) : DEFAULT_CONFIG.cacheTtlMs,
    timeoutMs: Number(resolved.timeoutMs) > 0 ? Number(resolved.timeoutMs) : DEFAULT_CONFIG.timeoutMs,
    historyLimit:
      Number(resolved.historyLimit) > 0 ? Math.min(200, Number(resolved.historyLimit)) : DEFAULT_CONFIG.historyLimit,
  });

  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => {
      // 准入交给官方 `connection`（Host/Origin 检查 + 浏览器会话鉴权），与官方
      // `/api` 同一套口径，这样经转发/反代部署也能用。
      //
      // 惰性取服务而不是写进 `inject` 依赖：非 Web 组合里没有 `connection` 时，
      // `createAuthorize` 会自动退回纯回环判定，不会因为缺服务整块路由不注册。
      const routes = createRoutes(upstream, {
        authorize: createAuthorize(() => webCtx.get('connection')),
      });
      const disposers = routes.map((route) => webCtx.webServer.register(route));
      webCtx.logger?.info?.(`dsh-vocaloid-weekly: 已注册 ${disposers.length} 条路由`);
      return () => {
        for (const dispose of disposers) dispose();
      };
    }, 'dsh-vocaloid-weekly: web routes');
  });

  ctx.inject(['tools'], (toolCtx) => {
    toolCtx.effect(() => {
      const definitions = createTools(upstream, { historyLimit: resolved.historyLimit });
      const disposers = definitions.map((definition) => toolCtx.tools.register(definition));
      toolCtx.logger?.info?.(
        `dsh-vocaloid-weekly: 已注册 ${definitions.length} 个 Agent 工具（${definitions.map((d) => d.name).join(', ')}）`,
      );
      return () => {
        for (const dispose of disposers) if (typeof dispose === 'function') dispose();
      };
    }, 'dsh-vocaloid-weekly: agent tools');
  });

  ctx.logger?.info?.(`dsh-vocaloid-weekly: 宿主半已激活（数据源 ${resolved.upstream}）`);
}
