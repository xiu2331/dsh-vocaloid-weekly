/**
 * 中V周刊 —— 上游数据源客户端。
 *
 * 数据来自 eVocalRank（周刊组的官方网页版榜单），路径形如：
 *   /data/info/info.json          → 全部期号清单
 *   /data/info/latest.json        → 最新一期全量数据
 *   /data/rank_data/<期号>.json   → 指定期号全量数据
 *
 * 上游是普通静态 JSON，没有鉴权、没有分页；本模块只做三件事：
 * 取、算名次变化、带 TTL 的缓存。
 *
 * @module dsh-vocaloid-weekly/fetch
 */

/** 从标题里认声库/歌手，用来给榜单项打标签（中V听众最关心的维度之一）。 */
const VOICE_TAGS = [
  ['洛天依', '洛天依'],
  ['诗岸Clay', '诗岸Clay'],
  ['诗岸', '诗岸'],
  ['星尘', '星尘'],
  ['言和', '言和'],
  ['乐正绫', '乐正绫'],
  ['乐正龙牙', '乐正龙牙'],
  ['墨清弦', '墨清弦'],
  ['初音未来', '初音未来'],
  ['重音テト', '重音テト'],
  ['镜音', '镜音'],
  ['GUMI', 'GUMI'],
  ['赤羽', '赤羽'],
  ['海伊', '海伊'],
  ['苍穹', '苍穹'],
  ['心华', '心华'],
  ['乐正', '乐正'],
];

/** 一条榜单项里我们从标题能认得出来的那个声库名；认不出返回空串。 */
export function voiceOf(title) {
  const text = String(title ?? '');
  for (const [needle, label] of VOICE_TAGS) {
    if (text.includes(needle)) return label;
  }
  return '';
}

/** `2026-11-15 08:00:00`（上游是无时区的北京时间）→ 带 +08:00 的 ISO 串。 */
function toIso(text) {
  const raw = String(text ?? '').trim();
  if (raw === '') return null;
  const normalized = raw.replace(' ', 'T');
  const withZone = /[+-]\d{2}:\d{2}$/.test(normalized) || normalized.endsWith('Z')
    ? normalized
    : `${normalized}+08:00`;
  const date = new Date(withZone);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** 上游把统计区间写成「2026年11月7日 3:00」，中文化没法直接给 new Date 用。 */
function parseChineseDate(text) {
  const matched = /^(\d{4})年(\d{1,2})月(\d{1,2})日\s+(\d{1,2}):(\d{2})$/.exec(String(text ?? '').trim());
  if (matched === null) return null;
  const [, y, mo, d, hh, mm] = matched;
  const pad = (n) => String(n).padStart(2, '0');
  return `${y}-${pad(mo)}-${pad(d)}T${pad(hh)}:${mm}:00+08:00`;
}

/** 期号发布时间的规律：每周日 08:00（北京时间）。用它推算下一期。 */
function nextIssueAt(pubIso) {
  if (pubIso === null) return null;
  const base = new Date(pubIso);
  // 往未来推 7 天；上游偶尔延迟，客户端只把它当作"大约"，不是硬承诺。
  return new Date(base.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
}

/** 把一条原始榜单项裁成界面真正要用的字段，顺手带上名次变化。 */
function projectItem(item, previous) {
  const avid = String(item?.avid ?? '');
  const prevRank = previous?.get(avid)?.rank;
  const rank = Number(item?.rank ?? 0);
  return {
    rank,
    prevRank: typeof prevRank === 'number' ? prevRank : null,
    // 正数=上升了几名，负数=下降了几名，null=上期不在榜（新上榜）。
    change: typeof prevRank === 'number' ? prevRank - rank : null,
    title: String(item?.title ?? ''),
    voice: voiceOf(item?.title),
    avid,
    url: String(item?.url ?? (avid === '' ? '' : `https://www.bilibili.com/video/${avid}/`)),
    cover: String(item?.coverurl ?? ''),
    pubdate: toIso(item?.pubdate),
    point: Number(item?.point ?? 0),
    play: Number(item?.play ?? 0),
    like: Number(item?.like ?? 0),
    coin: Number(item?.coin ?? 0),
    favorite: Number(item?.favorite ?? 0),
    share: Number(item?.share ?? 0),
    comment: Number(item?.comment ?? 0),
    danmaku: Number(item?.danmaku ?? 0),
  };
}

/** 参与排名的两部分：主榜 1–30 与副榜 31–110，主榜在前。 */
function projectRanks(payload, previousPayload) {
  const previous = new Map();
  for (const item of [...(previousPayload?.main_rank ?? []), ...(previousPayload?.second_rank ?? [])]) {
    if (item?.avid) previous.set(String(item.avid), { rank: Number(item.rank ?? 0) });
  }
  const main = (payload?.main_rank ?? []).map((item) => projectItem(item, previous));
  const second = (payload?.second_rank ?? []).map((item) => projectItem(item, previous));
  return { main, second, all: [...main, ...second], previous };
}

/**
 * 造一个带上游读取能力的客户端。
 *
 * @param {object} options
 * @param {string} options.upstream 数据根地址，例如 `https://www.evocalrank.com/data`
 * @param {number} options.cacheTtlMs 缓存毫秒数
 * @param {number} options.timeoutMs 单次请求超时毫秒数
 * @param {number} options.historyLimit 期号清单最多保留多少期
 * @param {typeof globalThis.fetch} [options.fetchImpl] 便于测试注入
 */
export function createUpstream(options) {
  const {
    upstream,
    cacheTtlMs,
    timeoutMs,
    historyLimit,
    fetchImpl = globalThis.fetch,
  } = options;

  const base = String(upstream).replace(/\/+$/, '');
  /** key → { at:number, value:unknown } */
  const cache = new Map();
  /** 封面图另有缓存：图比 JSON 大得多，单独限量。 */
  const covers = new Map();
  const COVER_BUDGET_BYTES = 24 * 1024 * 1024;

  async function getJson(path) {
    const url = `${base}${path}`;
    const hit = cache.get(url);
    if (hit !== undefined && Date.now() - hit.at < cacheTtlMs) return hit.value;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {
        signal: controller.signal,
        headers: {
          // 上游对空 UA 会直接 403；这里声明成普通客户端。
          'user-agent': 'dsh-vocaloid-weekly/1.0 (+harness plugin)',
          accept: 'application/json',
        },
      });
      if (!response.ok) {
        throw new Error(`上游返回 HTTP ${response.status}（${path}）`);
      }
      const value = await response.json();
      cache.set(url, { at: Date.now(), value });
      return value;
    } finally {
      clearTimeout(timer);
    }
  }

  /** 期号清单：把上游的 rank_list 压成 `{ issue, pubdate }`。 */
  async function listIssues() {
    const info = await getJson('/info/info.json');
    const rows = Array.isArray(info?.rank_list) ? info.rank_list : [];
    return rows
      .map((row) => Number(row?.rank_num))
      .filter((n) => Number.isInteger(n) && n > 0)
      .sort((a, b) => b - a)
      .slice(0, Math.max(1, historyLimit));
  }

  /** 取某一期的原始数据；不传期号就取最新一期。 */
  async function rawIssue(issue) {
    if (issue === undefined || issue === null || issue === 'latest') {
      return getJson('/info/latest.json');
    }
    return getJson(`/rank_data/${Number(issue)}.json`);
  }

  /**
   * 组装界面要的一期数据。
   *
   * @param {number|'latest'} [issue]
   * @param {{ withPrevious?: boolean }} [opts] 是否顺带取上一期算名次变化
   */
  async function issue(issue, opts = {}) {
    const withPrevious = opts.withPrevious !== false;
    const payload = await rawIssue(issue);
    if (payload === null || typeof payload !== 'object') {
      throw new Error('上游返回的数据格式不对');
    }

    const number = Number(payload.ranknum ?? 0);
    // 名次变化要跟上一期比；取不到上一期就把 change 留成 null，不编数据。
    let previousPayload = null;
    if (withPrevious && Number.isInteger(number) && number > 1) {
      try {
        previousPayload = await rawIssue(number - 1);
      } catch {
        previousPayload = null;
      }
    }

    const { main, second, all } = projectRanks(payload, previousPayload);
    const pubIso = toIso(payload.pubdate);
    const issues = await listIssues().catch(() => []);

    return {
      issue: number || null,
      pubdate: pubIso,
      nextIssueAt: nextIssueAt(pubIso),
      collectStart: parseChineseDate(payload.collect_start_time),
      collectEnd: parseChineseDate(payload.collect_end_time),
      videoUrl: String(payload.url ?? ''),
      cover: String(payload.coverurl ?? ''),
      hasPrevious: previousPayload !== null,
      statistic: {
        totalPlay: Number(payload?.statistic?.total_play ?? 0),
        totalCollect: Number(payload?.statistic?.total_collect_count ?? 0),
        newVideos: Number(payload?.statistic?.new_video_count ?? 0),
        newOnMain: Number(payload?.statistic?.new_in_mainrank_count ?? 0),
        newOnAny: Number(payload?.statistic?.new_in_rank_count ?? 0),
        pickUpCount: Number(payload?.statistic?.pick_up_count ?? 0),
      },
      main,
      second,
      // 助手推：编辑挑出来、但名次未必靠前的曲目。缺失时为 []。
      pickUp: (payload.pick_up ?? []).map((item) => projectItem(item, new Map())),
      // 主榜里的新上榜数，界面用来做提示。
      rising: all.filter((row) => row.change !== null && row.change > 0).length,
      issues: issues.map((num) => ({ issue: num })),
      fetchedAt: new Date().toISOString(),
    };
  }

  /**
   * 取封面图字节（带缓存）。上游的图来自 B 站 CDN，浏览器直连可能被防盗链拦，
   * 所以统一走 Host 代理。返回 `{ bytes, contentType }` 或 null。
   */
  async function cover(avid) {
    const key = String(avid);
    if (!/^av\d+$/.test(key)) return null;
    const hit = covers.get(key);
    if (hit !== undefined && Date.now() - hit.at < cacheTtlMs) return hit.value;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(`https://bilibilithumbnail.evocalrank.com/${key}`, {
        signal: controller.signal,
        headers: { 'user-agent': 'dsh-vocaloid-weekly/1.0', accept: 'image/*' },
      });
      if (!response.ok) return null;
      const bytes = new Uint8Array(await response.arrayBuffer());
      const value = {
        bytes,
        contentType: response.headers.get('content-type') ?? 'image/jpeg',
      };
      // 简单容量控制：超预算就从最早的条目开始丢。
      let total = 0;
      for (const entry of covers.values()) total += entry.value.bytes.byteLength;
      while (total > COVER_BUDGET_BYTES && covers.size > 0) {
        const oldestKey = covers.keys().next().value;
        total -= covers.get(oldestKey).value.bytes.byteLength;
        covers.delete(oldestKey);
      }
      covers.set(key, { at: Date.now(), value });
      return value;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /** 丢弃全部缓存（界面的"刷新"按钮用）。 */
  function invalidate() {
    cache.clear();
    // 封面图不跟着清：它按 av 号定位、内容几乎不变，清了只会让界面白一下。
  }

  return { issue, cover, invalidate, listIssues };
}
