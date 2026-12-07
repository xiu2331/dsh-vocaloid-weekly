/**
 * 中V周刊（dsh-vocaloid-weekly）—— 客户端半（浏览器 bundle）。
 *
 * 宿主 `exports["./client"]` 指向这里：一个自注册的懒工厂，由
 * `window.__ModuleLoader__` 在加载器里注册。`id` 必须等于包名。
 *
 * 约束（官方 cordis-plugin-development 的 UI 规则）：
 *  - 只从平台冻结模块表 require（react），不 import 任何其它 Harness Client 包；
 *  - 只用 `--dsw-alias-*` 主题 token，不写字面色值（封面图属内容，不做染色）；
 *  - 通过 slot 扩展，不写组件之外的 DOM、不 append 到 body；
 *  - 工厂体内无副作用，资源都在 `apply` 里用 ctx.effect 注册并返回清理函数。
 *
 * 数据通道：宿主 HTTP 路由。用**文档相对路径**（GUI 用 `<base href="./">`，
 * 根绝对路径会在子路径部署下逃出前缀）。
 */

window.__ModuleLoader__.load({
  id: 'dsh-vocaloid-weekly',

  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'vocaloid-weekly';
    const API = 'api/dsh-vocaloid-weekly';
    const STYLE_TAG_ID = 'dsh-vocaloid-weekly';

    // ---------------------------------------------------------------- 文案

    const zh = {
      'meta.title': '中V周刊',
      'meta.description': '每周日的虚拟歌手中文曲排行榜，名次涨跌和走势一眼看到。',
      'entry.label': '中V周刊',
      'panel.title': '中V周刊',
      'panel.subtitle': '周刊虚拟歌手中文曲排行榜 · 每周日 08:00 更新',
      'tab.main': '主榜',
      'tab.second': '副榜',
      'tab.pickup': '助手推',
      'action.refresh': '刷新',
      'action.retry': '重试',
      'action.newer': '更新一期',
      'action.older': '往早一期',
      'action.play': '在 B 站打开',
      'state.loading': '正在读取榜单…',
      'state.failed': '读取失败：{error}',
      'state.refreshing': '刷新中…',
      'issue.label': '第 {n} 期',
      'issue.latest': '最新',
      'meta.published': '发布',
      'meta.collect': '统计区间',
      'meta.next': '下一期预计',
      'meta.beforeAny': '第一期',
      'stat.play': '总播放',
      'stat.collect': '总收藏',
      'stat.newVideos': '新投稿',
      'stat.newOnMain': '主榜新上榜',
      'badge.new': '新',
      'badge.up': '↑{n}',
      'badge.down': '↓{n}',
      'badge.flat': '—',
      'col.rank': '名次',
      'col.track': '曲目',
      'col.play': '播放',
      'col.like': '点赞',
      'col.coin': '投币',
      'empty.main': '这一期主榜没有取到曲目。',
      'empty.second': '这一期没有副榜数据。',
      'empty.pickup': '这一期没有助手推。',
      'hint.noPrev': '这是可查的最早一期，没有上一期可对比。',
      'hint.issueMissing': '这一期没有取到，换一期看看。',
      'hint.coverOff': '封面未加载',
      'foot.source': '数据来自 eVocalRank（周刊网页版），由 非洲のGUMI酱 的周刊组制作。',
    };

    const en = {
      'meta.title': 'C-Vocaloid Weekly',
      'meta.description': 'The weekly Chinese Vocaloid song chart, with rank moves and trends at a glance.',
      'entry.label': 'C-Vocaloid Weekly',
      'panel.title': 'C-Vocaloid Weekly',
      'panel.subtitle': 'Weekly Chinese Vocaloid Song Chart · updated every Sunday 08:00',
      'tab.main': 'Top 30',
      'tab.second': '31–110',
      'tab.pickup': "Editor's picks",
      'action.refresh': 'Refresh',
      'action.retry': 'Retry',
      'action.newer': 'Newer',
      'action.older': 'Older',
      'action.play': 'Open on Bilibili',
      'state.loading': 'Reading the chart…',
      'state.failed': 'Failed to load: {error}',
      'state.refreshing': 'Refreshing…',
      'issue.label': 'Issue {n}',
      'issue.latest': 'latest',
      'meta.published': 'Published',
      'meta.collect': 'Counting window',
      'meta.next': 'Next issue',
      'meta.beforeAny': 'first issue',
      'stat.play': 'Plays',
      'stat.collect': 'Favorites',
      'stat.newVideos': 'New entries',
      'stat.newOnMain': 'New in Top 30',
      'badge.new': 'NEW',
      'badge.up': '↑{n}',
      'badge.down': '↓{n}',
      'badge.flat': '—',
      'col.rank': 'Rank',
      'col.track': 'Track',
      'col.play': 'Plays',
      'col.like': 'Likes',
      'col.coin': 'Coins',
      'empty.main': 'No tracks in the Top 30 for this issue.',
      'empty.second': 'No lower-chart data for this issue.',
      'empty.pickup': "No editor's picks for this issue.",
      'hint.noPrev': 'This is the oldest issue we can reach, so there is no previous issue to compare.',
      'hint.issueMissing': "This issue could not be read. Try another one.",
      'hint.coverOff': 'No cover',
      'foot.source': 'Data from eVocalRank (the chart’s web edition), produced by GUMI’s weekly chart team.',
    };

    // ---------------------------------------------------------------- 样式

    const CSS = `
.dshvw-root{display:flex;flex-direction:column;height:100%;min-height:0;color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px}
.dshvw-head{display:flex;align-items:flex-start;gap:12px;padding:18px 24px 12px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.dshvw-headtext{flex:1 1 auto;min-width:0}
.dshvw-h1{margin:0;font-size:18px;line-height:26px;font-weight:600}
.dshvw-sub{margin:3px 0 0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:19px}
.dshvw-headtools{display:flex;align-items:center;gap:6px;flex:0 0 auto;padding-top:2px}
.dshvw-iconbtn{border:1px solid var(--dsw-alias-border-l1);background:0 0;color:var(--dsw-alias-label-secondary);border-radius:7px;width:28px;height:28px;padding:0;font:inherit;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center}
.dshvw-iconbtn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshvw-iconbtn:disabled{opacity:.4;cursor:default}
.dshvw-ghost{color:var(--dsw-alias-label-secondary);background:0 0;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;padding:4px 11px;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap}
.dshvw-ghost:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshvw-ghost:disabled{opacity:.4;cursor:default}
.dshvw-issue{display:flex;align-items:center;gap:10px;padding:11px 24px;border-bottom:1px solid var(--dsw-alias-border-l1);flex-wrap:wrap;font-size:12.5px;line-height:19px;color:var(--dsw-alias-label-secondary)}
.dshvw-issue strong{color:var(--dsw-alias-label-primary);font-weight:600}
.dshvw-dot{color:var(--dsw-alias-border-l2)}
.dshvw-body{flex:1 1 auto;min-height:0;overflow:auto;padding:16px 24px 28px}
.dshvw-tabs{display:flex;gap:2px;margin-bottom:14px;flex-wrap:wrap}
.dshvw-tab{padding:5px 11px;border:0;border-radius:7px;font:inherit;font-size:13px;cursor:pointer;color:var(--dsw-alias-label-secondary);background:0 0;white-space:nowrap}
.dshvw-tab:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshvw-tab.is-active{background:var(--dsw-alias-interactive-bg-active);color:var(--dsw-alias-label-primary);font-weight:600}

/* ---- 头名三甲 ---- */
.dshvw-podium{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:18px}
.dshvw-champ{display:flex;gap:11px;padding:11px;border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-layer-1);text-decoration:none;color:inherit;min-width:0}
.dshvw-champ:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.dshvw-champcover{flex:0 0 auto;width:74px;height:47px;border-radius:6px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center}
.dshvw-champcover img{width:100%;height:100%;object-fit:cover;display:block}
.dshvw-champbody{min-width:0;display:flex;flex-direction:column;gap:2px}
.dshvw-champrank{font-size:11px;line-height:16px;font-weight:700;color:var(--dsw-alias-brand-primary);letter-spacing:.04em}
.dshvw-champtitle{font-size:13px;line-height:19px;font-weight:600;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.dshvw-champmeta{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}

/* ---- 列表 ---- */
.dshvw-list{display:flex;flex-direction:column;border-top:1px solid var(--dsw-alias-border-l1)}
.dshvw-row{display:grid;grid-template-columns:44px 54px minmax(0,1fr) 72px 72px 72px;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--dsw-alias-border-l1);text-decoration:none;color:inherit}
.dshvw-row:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dshvw-rankwrap{display:flex;align-items:baseline;gap:4px}
.dshvw-rank{font-size:14px;line-height:20px;font-weight:600;font-variant-numeric:tabular-nums}
.dshvw-rank.is-top{color:var(--dsw-alias-brand-primary)}
.dshvw-chg{font-size:10.5px;line-height:15px;font-variant-numeric:tabular-nums;white-space:nowrap}
.dshvw-chg.is-up{color:var(--dsw-alias-state-success-primary)}
.dshvw-chg.is-down{color:var(--dsw-alias-state-error-primary)}
.dshvw-chg.is-new{color:var(--dsw-alias-brand-primary);font-weight:600}
.dshvw-chg.is-flat{color:var(--dsw-alias-state-idle-primary)}
.dshvw-cover{width:54px;height:34px;border-radius:5px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;font-size:9px;color:var(--dsw-alias-label-secondary)}
.dshvw-cover img{width:100%;height:100%;object-fit:cover;display:block}
.dshvw-track{min-width:0}
.dshvw-title{font-size:13px;line-height:19px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshvw-voices{display:flex;gap:5px;margin-top:2px;flex-wrap:wrap}
.dshvw-voice{font-size:10px;line-height:15px;padding:0 5px;border-radius:3px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dshvw-num{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.dshvw-numhead{font-size:10.5px;line-height:15px;color:var(--dsw-alias-label-secondary);text-align:right;padding-bottom:2px}
.dshvw-empty{color:var(--dsw-alias-label-secondary);max-width:52ch;padding:30px 0;font-size:13.5px;line-height:21px}
.dshvw-error{display:flex;align-items:center;gap:10px;margin:0 0 14px;padding:10px 12px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:8px;font-size:13px}
.dshvw-error .dshvw-ghost{margin-left:auto}
.dshvw-note{margin:12px 0 0;font-size:11.5px;line-height:17px;color:var(--dsw-alias-label-secondary)}
.dshvw-foot{margin-top:22px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}
.dshvw-foot a{color:var(--dsw-alias-brand-primary);text-decoration:none}
.dshvw-foot a:hover{text-decoration:underline}
@media (max-width:760px){
  .dshvw-row{grid-template-columns:40px 46px minmax(0,1fr) 62px}
  .dshvw-row .dshvw-num.is-extra{display:none}
  .dshvw-cover{width:46px;height:29px}
}
`;

    /** 幂等地把样式注入 document.head；返回移除函数。 */
    function installStyles() {
      if (typeof document === 'undefined') return () => {};
      const selector = `style[data-plugin-css=${JSON.stringify(STYLE_TAG_ID)}]`;
      if (document.querySelector(selector) !== null) return () => {};
      const tag = document.createElement('style');
      tag.dataset.pluginCss = STYLE_TAG_ID;
      tag.textContent = CSS;
      document.head.appendChild(tag);
      return () => {
        if (tag.parentNode !== null) tag.parentNode.removeChild(tag);
      };
    }

    // ------------------------------------------------------------ 数据通道

    async function request(path, init) {
      const response = await fetch(`${API}${path}`, {
        headers: init?.body === undefined ? undefined : { 'content-type': 'application/json' },
        ...init,
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        throw new Error(`HTTP ${response.status}`);
      }
      if (!response.ok || payload?.ok !== true) {
        throw new Error(payload?.error?.message ?? `HTTP ${response.status}`);
      }
      return payload.value;
    }

    const api = {
      snapshot: (issue) =>
        request(issue === undefined || issue === null ? '/snapshot' : `/snapshot?issue=${encodeURIComponent(issue)}`),
      refresh: () => request('/refresh', { method: 'POST', body: '{}' }),
      cover: (avid) => `${API}/cover?avid=${encodeURIComponent(avid)}`,
    };

    // -------------------------------------------------------------- 小工具

    const cls = (...parts) => parts.filter(Boolean).join(' ');

    /** 上游是北京时间；这里固定按 +08:00 渲染，不跟着浏览器时区漂。 */
    function beijing(iso) {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return null;
      return new Date(d.getTime() + 8 * 60 * 60 * 1000);
    }

    const pad2 = (n) => String(n).padStart(2, '0');

    /** `11-15 08:00`：界面里最常用的短格式。 */
    function shortStamp(iso) {
      const d = beijing(iso);
      if (d === null) return '—';
      return `${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
    }

    /** `11-07 03:00 → 11-14 03:00`：统计区间。 */
    function windowText(startIso, endIso) {
      const a = beijing(startIso);
      const b = beijing(endIso);
      if (a === null || b === null) return '—';
      return `${shortStamp(startIso)} → ${shortStamp(endIso)}`;
    }

    function compactNumber(n) {
      const value = Number(n ?? 0);
      if (!Number.isFinite(value)) return '0';
      if (value >= 100000000) return `${(value / 100000000).toFixed(1)}亿`;
      if (value >= 10000) return `${(value / 10000).toFixed(1)}万`;
      return value.toLocaleString('en-US');
    }

    // --------------------------------------------------- 侧边栏字形（图标）

    function ChartGlyph({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          'aria-hidden': true,
          focusable: false,
          style: { display: 'block' },
        },
        // 三条高低不一的音柱 + 顶部一颗音符，读作"排行榜/音乐"。
        h('rect', { x: 3.2, y: 13, width: 3.4, height: 7.2, rx: 1.1, fill: 'currentColor', opacity: 0.55 }),
        h('rect', { x: 8.4, y: 9.2, width: 3.4, height: 11, rx: 1.1, fill: 'currentColor', opacity: 0.78 }),
        h('rect', { x: 13.6, y: 4.6, width: 3.4, height: 15.6, rx: 1.1, fill: 'currentColor' }),
        h('path', {
          d: 'M19.4 3.4v6.1',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinecap: 'round',
        }),
      );
    }

    // -------------------------------------------------------------- 头部

    function Head({ t, issue, onNewer, onOlder, onRefresh, refreshing, canNewer, canOlder }) {
      return h(
        'header',
        { className: 'dshvw-head' },
        h(
          'div',
          { className: 'dshvw-headtext' },
          h('h1', { className: 'dshvw-h1' }, t('panel.title')),
          h('p', { className: 'dshvw-sub' }, t('panel.subtitle')),
        ),
        h(
          'div',
          { className: 'dshvw-headtools' },
          h(
            'button',
            {
              type: 'button',
              className: 'dshvw-iconbtn',
              title: t('action.older'),
              'aria-label': t('action.older'),
              disabled: !canOlder,
              onClick: onOlder,
            },
            '‹',
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dshvw-iconbtn',
              title: t('action.newer'),
              'aria-label': t('action.newer'),
              disabled: !canNewer,
              onClick: onNewer,
            },
            '›',
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dshvw-ghost',
              disabled: refreshing,
              onClick: onRefresh,
            },
            refreshing ? t('state.refreshing') : t('action.refresh'),
          ),
        ),
      );
    }

    // -------------------------------------------------------------- 三甲

    function PodiumCard({ row, t }) {
      return h(
        'a',
        {
          className: 'dshvw-champ',
          href: row.url,
          target: '_blank',
          rel: 'noreferrer',
          title: row.title,
        },
        h(
          'div',
          { className: 'dshvw-champcover' },
          h('img', {
            src: api.cover(row.avid),
            alt: '',
            loading: 'lazy',
            onError: (event) => {
              event.currentTarget.style.display = 'none';
            },
          }),
        ),
        h(
          'div',
          { className: 'dshvw-champbody' },
          h('span', { className: 'dshvw-champrank' }, `#${row.rank}${row.voice === '' ? '' : ` · ${row.voice}`}`),
          h('span', { className: 'dshvw-champtitle' }, row.title),
          h('span', { className: 'dshvw-champmeta' }, `${compactNumber(row.play)} 播放 · ${compactNumber(row.like)} 赞`),
        ),
      );
    }

    // -------------------------------------------------------------- 单行

    function TrackRow({ row, t }) {
      const chgClass =
        row.change === null ? 'is-new' : row.change > 0 ? 'is-up' : row.change < 0 ? 'is-down' : 'is-flat';
      const chgText =
        row.change === null
          ? t('badge.new')
          : row.change > 0
            ? t('badge.up', { n: row.change })
            : row.change < 0
              ? t('badge.down', { n: -row.change })
              : t('badge.flat');

      return h(
        'a',
        { className: 'dshvw-row', href: row.url, target: '_blank', rel: 'noreferrer', title: row.title },
        h(
          'div',
          { className: 'dshvw-rankwrap' },
          h('span', { className: cls('dshvw-rank', row.rank <= 3 && 'is-top') }, String(row.rank)),
          h('span', { className: cls('dshvw-chg', chgClass) }, chgText),
        ),
        h(
          'div',
          { className: 'dshvw-cover' },
          h('img', {
            src: api.cover(row.avid),
            alt: '',
            loading: 'lazy',
            onError: (event) => {
              const holder = event.currentTarget.parentNode;
              event.currentTarget.remove();
              if (holder !== null) holder.textContent = '—';
            },
          }),
        ),
        h(
          'div',
          { className: 'dshvw-track' },
          h('div', { className: 'dshvw-title' }, row.title),
          row.voice === ''
            ? null
            : h('div', { className: 'dshvw-voices' }, h('span', { className: 'dshvw-voice' }, row.voice)),
        ),
        h('div', { className: 'dshvw-num' }, compactNumber(row.play)),
        h('div', { className: 'dshvw-num is-extra' }, compactNumber(row.like)),
        h('div', { className: 'dshvw-num is-extra' }, compactNumber(row.coin)),
      );
    }

    // -------------------------------------------------------------- 主面板

    function WeeklyPanel({ t }) {
      // `issue` = 当前请求的期号（null 表示"最新"）；`data` 是拿回来的那一期。
      const [issue, setIssue] = React.useState(null);
      const [data, setData] = React.useState(null);
      const [status, setStatus] = React.useState('loading');
      const [error, setError] = React.useState(null);
      const [tab, setTab] = React.useState('main');
      const [refreshing, setRefreshing] = React.useState(false);

      const load = React.useCallback(
        async (target) => {
          try {
            const value = await api.snapshot(target);
            setData(value);
            setStatus('ready');
            setError(null);
          } catch (err) {
            // 已经有内容时不要把它顶掉：沿用的旧数据比一片空白有用。
            setError(String(err?.message ?? err));
            setStatus((current) => (current === 'ready' ? 'ready' : 'failed'));
          }
        },
        [],
      );

      React.useEffect(() => {
        load(issue);
      }, [load, issue]);

      /**
       * 榜单每周日才更新一次，没必要轮询得很勤；但用户可能开着面板过夜。
       * 每 15 分钟轻量补一次，窗口重新获得焦点时立刻补一次。
       */
      React.useEffect(() => {
        const timer = setInterval(() => load(issue), 15 * 60 * 1000);
        const onFocus = () => load(issue);
        window.addEventListener('focus', onFocus);
        return () => {
          clearInterval(timer);
          window.removeEventListener('focus', onFocus);
        };
      }, [load, issue]);

      const refresh = React.useCallback(async () => {
        setRefreshing(true);
        try {
          await api.refresh();
          await load(issue);
        } catch (err) {
          setError(String(err?.message ?? err));
        } finally {
          setRefreshing(false);
        }
      }, [load, issue]);

      // 期号清单里能翻到的最早一期；越界就禁用箭头。
      const knownIssues = data?.issues ?? [];
      const oldest = knownIssues.length > 0 ? knownIssues[knownIssues.length - 1].issue : null;
      const newest = knownIssues.length > 0 ? knownIssues[0].issue : null;
      const current = data?.issue ?? null;

      const canNewer = current !== null && newest !== null && current < newest;
      const canOlder = current !== null && oldest !== null && current > oldest;

      const goNewer = () =>
        setIssue(current !== null && newest !== null && current + 1 < newest ? current + 1 : null);
      const goOlder = () => {
        if (current !== null && current > 1) setIssue(current - 1);
      };

      const rows = data === null ? [] : tab === 'second' ? data.second : tab === 'pickup' ? data.pickUp : data.main;
      const podium = data === null ? [] : data.main.slice(0, 3);

      const tabs = [
        ['main', t('tab.main'), data?.main.length ?? 0],
        ['second', t('tab.second'), data?.second.length ?? 0],
        ['pickup', t('tab.pickup'), data?.pickUp.length ?? 0],
      ];

      let body;
      if (status === 'loading' && data === null) {
        body = h('div', { className: 'dshvw-empty' }, t('state.loading'));
      } else if (status === 'failed') {
        body = h(
          'div',
          { className: 'dshvw-empty' },
          t('state.failed', { error: error ?? '' }),
          h(
            'div',
            { style: { marginTop: 10 } },
            h('button', { type: 'button', className: 'dshvw-ghost', onClick: () => load(issue) }, t('action.retry')),
          ),
        );
      } else if (rows.length === 0) {
        body = h(
          'div',
          { className: 'dshvw-empty' },
          tab === 'second' ? t('empty.second') : tab === 'pickup' ? t('empty.pickup') : t('empty.main'),
        );
      } else {
        body = h(
          React.Fragment,
          null,
          // 三甲只在主榜视图出现：副榜第 31 名摆头名卡片会让人误解名次。
          tab === 'main'
            ? h(
                'div',
                { className: 'dshvw-podium' },
                ...podium.map((row) => h(PodiumCard, { key: row.avid, row, t })),
              )
            : null,
          h(
            'div',
            { className: 'dshvw-list' },
            ...rows.map((row) => h(TrackRow, { key: `${tab}-${row.avid}`, row, t })),
          ),
        );
      }

      return h(
        'div',
        { className: 'dshvw-root' },
        h(Head, {
          t,
          issue: current,
          onNewer: goNewer,
          onOlder: goOlder,
          onRefresh: refresh,
          refreshing,
          canNewer,
          canOlder,
        }),
        data === null
          ? null
          : h(
              'div',
              { className: 'dshvw-issue' },
              h('strong', null, t('issue.label', { n: data.issue ?? '—' })),
              h('span', null, `${t('meta.published')} ${shortStamp(data.pubdate)}`),
              h('span', { className: 'dshvw-dot' }, '·'),
              h('span', null, `${t('meta.collect')} ${windowText(data.collectStart, data.collectEnd)}`),
              h('span', { className: 'dshvw-dot' }, '·'),
              h('span', null, `${t('meta.next')} ${shortStamp(data.nextIssueAt)}`),
              h('span', { className: 'dshvw-dot' }, '·'),
              h('span', null, `${t('stat.play')} ${compactNumber(data.statistic.totalPlay)}`),
              h('span', { className: 'dshvw-dot' }, '·'),
              h('span', null, `${t('stat.newOnMain')} ${data.statistic.newOnMain}`),
            ),
        h(
          'div',
          { className: 'dshvw-body' },
          error === null
            ? null
            : h(
                'div',
                { className: 'dshvw-error' },
                t('state.failed', { error }),
                h('button', { type: 'button', className: 'dshvw-ghost', onClick: () => setError(null) }, '×'),
              ),
          h(
            'div',
            { className: 'dshvw-tabs' },
            ...tabs.map(([id, label, count]) =>
              h(
                'button',
                {
                  key: id,
                  type: 'button',
                  className: cls('dshvw-tab', tab === id && 'is-active'),
                  onClick: () => setTab(id),
                },
                `${label} ${count}`,
              ),
            ),
          ),
          body,
          data !== null && data.hasPrevious === false
            ? h('p', { className: 'dshvw-note' }, t('hint.noPrev'))
            : null,
          h(
            'div',
            { className: 'dshvw-foot' },
            t('foot.source'),
            data?.videoUrl
              ? h(
                  React.Fragment,
                  null,
                  ' · ',
                  h('a', { href: data.videoUrl, target: '_blank', rel: 'noreferrer' }, t('action.play')),
                )
              : null,
          ),
        ),
      );
    }

    // ------------------------------------------------------------ 插件装配

    return {
      // 客户端**服务名**依赖（与 package.json 的 dsh.client.inject 不同，后者是包 id 排序）。
      inject: ['slots', 'locale'],

      apply(ctx) {
        ctx.effect(installStyles, 'dsh-vocaloid-weekly: styles');
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-vocaloid-weekly: dictionaries');
        const t = ctx.locale.bind(NS);

        // 侧边栏「全局面板图标」：id 必须与下面 main 的 key 相同，
        // shell 才能把点击接到这个面板上。
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            { name: 'sidebar.panellist', id: 'vocaloid-weekly', order: 38, label: () => t('entry.label') },
            ChartGlyph,
          ),
        );

        // 中央主面板：root 作用域的 keyed slot，按侧边栏条目 id 分发。
        ctx.slots.inject('main', () =>
          ctx.slots.register({ name: 'main', key: 'vocaloid-weekly', locale: NS }, WeeklyPanel),
        );
      },
    };
  },
});
