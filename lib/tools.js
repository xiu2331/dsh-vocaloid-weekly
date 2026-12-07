/**
 * 中V周刊 —— Agent 工具。
 *
 * 两个 `vocaloid_*` 工具：查最新/指定期号的榜单，查某首歌的近期走势。
 * 与界面**读同一条数据通道**（同一个 createUpstream 实例 / 同一份缓存），
 * 所以 Agent 看到的和面板上显示的是同一份快照。
 *
 * 本文件不 import 任何 `@deepseek-ai/*` 包：工具定义用原始 JSON Schema，
 * 由 `ctx.tools.register()` 直接接收。
 *
 * @module dsh-vocaloid-weekly/tools
 */

const text = (value) => [{ type: 'text', text: value }];

const pad2 = (n) => String(n).padStart(2, '0');

function formatTime(iso) {
  if (typeof iso !== 'string' || iso === '') return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const beijing = new Date(d.getTime() + 8 * 60 * 60 * 1000);
  return `${beijing.getUTCFullYear()}-${pad2(beijing.getUTCMonth() + 1)}-${pad2(beijing.getUTCDate())} ${pad2(beijing.getUTCHours())}:${pad2(beijing.getUTCMinutes())}`;
}

/** 涨跌写成人能读的短标记。 */
function changeMark(row) {
  if (row.change === null) return '新上榜';
  if (row.change > 0) return `↑${row.change}`;
  if (row.change < 0) return `↓${-row.change}`;
  return '—';
}

function renderRow(row) {
  const bits = [`#${row.rank}`, changeMark(row), row.title];
  if (row.voice !== '') bits.push(`(${row.voice})`);
  bits.push(`· 播放 ${row.play.toLocaleString('en-US')}`);
  return `- ${bits.join(' ')}`;
}

/**
 * 组装工具定义数组。
 *
 * @param {object} upstream - `createUpstream()` 的产物
 * @param {object} [options]
 * @param {number} [options.historyLimit] 期号清单最多列多少期
 * @returns {Array<object>} 可直接交给 `ctx.tools.register()` 的定义
 */
export function createTools(upstream, options = {}) {
  const historyLimit = Number.isInteger(options.historyLimit) ? options.historyLimit : 30;

  return [
    // ------------------------------------------------------------ 查榜
    {
      name: 'vocaloid_rank',
      description:
        '查「周刊虚拟歌手中文曲排行榜」（中V周刊，B站 UP 主 非洲のGUMI酱 制作）的榜单。'
        + '每周日 08:00 更新一期，主榜 1–30、副榜 31–110。'
        + '不传 issue 就取最新一期；传期号可看往期。名次变化是跟上一期比。',
      parameters: {
        type: 'object',
        properties: {
          issue: {
            type: 'integer',
            description: '期号，例如 745。省略表示最新一期。',
          },
          scope: {
            type: 'string',
            enum: ['main', 'second', 'all'],
            description: '取哪一段：main=主榜 1–30（缺省），second=副榜，all=全部。',
          },
          limit: {
            type: 'integer',
            description: '最多返回几条，缺省 15，最多 110。',
          },
        },
        additionalProperties: false,
      },
      timeoutMs: 20000,
      isConcurrencySafe: () => true,
      output: {
        schema: {
          type: 'object',
          properties: {
            issue: { type: 'integer' },
            pubdate: { type: 'string' },
            nextIssueAt: { type: 'string' },
            collectStart: { type: 'string' },
            collectEnd: { type: 'string' },
            videoUrl: { type: 'string' },
            totalPlay: { type: 'integer' },
            totalCollect: { type: 'integer' },
            newVideos: { type: 'integer' },
            rows: { type: 'array', items: { type: 'object' } },
            count: { type: 'integer' },
          },
          required: ['issue', 'pubdate', 'nextIssueAt', 'rows', 'count'],
        },
        render: (_args, value) => {
          if (value.count === 0) return text(`♪${value.issue} 没有取到曲目。`);
          const head = [
            `♪${value.issue} 中V周刊`,
            `发布 ${formatTime(value.pubdate)}（每周日 08:00）`,
            `统计 ${formatTime(value.collectStart)} → ${formatTime(value.collectEnd)}`,
            `下一期预计 ${formatTime(value.nextIssueAt)}`,
          ].join(' · ');
          const stats = `总播放 ${value.totalPlay.toLocaleString('en-US')} · 总收藏 ${value.totalCollect.toLocaleString('en-US')} · 新投稿 ${value.newVideos}`;
          const body = value.rows.map(renderRow).join('\n');
          return text(`${head}\n${stats}\n\n${body}\n\n视频：${value.videoUrl}`);
        },
      },
      async execute(args) {
        const input = args ?? {};
        const scope = input.scope === 'second' || input.scope === 'all' ? input.scope : 'main';
        const limit = Number.isFinite(input.limit) ? Math.max(1, Math.min(110, input.limit)) : 15;
        const data = await upstream.issue(
          Number.isInteger(input.issue) && input.issue > 0 ? input.issue : 'latest',
          { withPrevious: true },
        );

        const pool = scope === 'second' ? data.second : scope === 'all' ? [...data.main, ...data.second] : data.main;
        const rows = pool.slice(0, limit).map((row) => ({
          rank: row.rank,
          change: row.change,
          prevRank: row.prevRank,
          title: row.title,
          voice: row.voice,
          avid: row.avid,
          play: row.play,
          like: row.like,
          coin: row.coin,
          favorite: row.favorite,
        }));

        return {
          issue: data.issue ?? 0,
          pubdate: data.pubdate ?? '',
          nextIssueAt: data.nextIssueAt ?? '',
          collectStart: data.collectStart ?? '',
          collectEnd: data.collectEnd ?? '',
          videoUrl: data.videoUrl,
          totalPlay: data.statistic.totalPlay,
          totalCollect: data.statistic.totalCollect,
          newVideos: data.statistic.newVideos,
          rows,
          count: rows.length,
        };
      },
    },

    // ------------------------------------------------------------ 查曲
    {
      name: 'vocaloid_track',
      description:
        '查中V周刊里某首歌最近几期的名次走势：按标题关键词匹配，'
        + '返回它在每一期的名次、涨跌和关键数据。适合判断一首歌是持续在涨还是一闪而过。',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '曲名关键词，例如「直到明天」「自由飞翔」。' },
          issues: {
            type: 'integer',
            description: '往回查多少期，缺省 6，最多 20。',
          },
        },
        required: ['query'],
        additionalProperties: false,
      },
      timeoutMs: 45000,
      isConcurrencySafe: () => true,
      output: {
        schema: {
          type: 'object',
          properties: {
            query: { type: 'string' },
            matched: { type: 'string' },
            tracked: { type: 'array', items: { type: 'object' } },
          },
          required: ['query', 'matched', 'tracked'],
        },
        render: (_args, value) => {
          if (value.tracked.length === 0) {
            return text(`最近这些期里没找到标题含「${value.query}」的曲目。`);
          }
          const lines = value.tracked.map(
            (row) =>
              `- ♪${row.issue}（${formatTime(row.pubdate).slice(0, 10)}）：#${row.rank} ${row.change === null ? '新上榜' : row.change > 0 ? `↑${row.change}` : row.change < 0 ? `↓${-row.change}` : '—'} · 播放 ${row.play.toLocaleString('en-US')}`,
          );
          return text(`「${value.matched}」最近 ${value.tracked.length} 期：\n${lines.join('\n')}`);
        },
      },
      async execute(args) {
        const input = args ?? {};
        const query = String(input.query ?? '').trim();
        if (query === '') throw new Error('缺少 query（曲名关键词）');
        const depth = Number.isFinite(input.issues) ? Math.max(1, Math.min(20, input.issues)) : 6;

        const issues = await upstream.listIssues();
        const pool = issues.slice(0, depth);
        const needle = query.toLowerCase();

        /** 逐期找第一首标题命中的曲目；同一首歌跨期可能名次不同，按 avid 归并。 */
        const found = [];
        let matchedTitle = '';
        for (const issueNumber of pool) {
          let data;
          try {
            data = await upstream.issue(issueNumber, { withPrevious: true });
          } catch {
            continue;
          }
          const hit = [...data.main, ...data.second].find((row) =>
            row.title.toLowerCase().includes(needle),
          );
          if (hit === undefined) continue;
          if (matchedTitle === '') matchedTitle = hit.title;
          found.push({
            issue: data.issue ?? issueNumber,
            pubdate: data.pubdate ?? '',
            rank: hit.rank,
            change: hit.change,
            play: hit.play,
            avid: hit.avid,
            title: hit.title,
          });
        }

        return { query, matched: matchedTitle === '' ? query : matchedTitle, tracked: found };
      },
    },
  ];
}
