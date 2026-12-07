# 中V周刊 · dsh-vocaloid-weekly

在 DeepSeek Harness 里直接查看 **B 站「周刊虚拟歌手中文曲排行榜」**（中V周刊）的榜单数据：名次涨跌、播放量、评论数、助手推（Pickup），每周日 08:00 更新一期。

[English](README.en.md) · [简体中文]

---

## 这是什么

「中V周刊」是由 B 站 UP 主 **非洲のGUMI酱** 的周刊组制作的虚拟歌手中文曲排行榜，主榜 1–30 名、副榜 31–110 名，每周日更新。

本插件把这份榜单接进 DeepSeek Harness，让你在对话里直接查询：

- 某一期的主榜 / 副榜 / 全部排名
- 某首歌在最近若干期的名次走势（判断是持续上升还是一闪而过）
- 每首歌的播放量、评论数、收藏数、点赞数、硬币数
- 名次相比上一期的涨跌、是否为助手推（Pickup）

## 提供的工具

### `vocaloid_rank` — 查榜

查某一期的完整榜单。

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `issue` | integer | 期号，例如 `745`。省略则取最新一期 |
| `scope` | string | `main` = 主榜 1–30（缺省）、`second` = 副榜 31–110、`all` = 全部 |
| `limit` | integer | 最多返回几条，缺省 15，最多 110 |

返回：期号、发布日期、下一期时间、采集起止时间、视频链接，以及每首歌的名次、涨跌、曲名、UP 主、播放/评论/收藏/点赞/硬币数据和封面。

### `vocaloid_track` — 查曲

查某首歌最近几期的名次走势，按标题关键词匹配。

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `query` | string | 曲名关键词，例如 `直到明天`（必填） |
| `issues` | integer | 往回查多少期，缺省 6，最多 20 |

返回：匹配到的曲名，以及它在每一期的名次、涨跌和关键数据。

## 安装

本插件面向 **DeepSeek Harness**。

```bash
# 在你的 DSH profile 目录下
dsh plugin add dsh-vocaloid-weekly
```

或者，把本仓库放进你的插件目录，然后在 profile 的 `cordis.patch.yml` 里加上：

```yaml
- id: dsh-vocaloid-weekly
  config:
    upstream: https://www.evocalrank.com/data
    cacheTtlMs: 600000
    timeoutMs: 15000
    historyLimit: 30
```

### 配置项

| 键 | 缺省值 | 说明 |
| --- | --- | --- |
| `upstream` | `https://www.evocalrank.com/data` | 数据根地址 |
| `cacheTtlMs` | `600000`（10 分钟） | 上游响应缓存时长 |
| `timeoutMs` | `15000` | 单次请求超时 |
| `historyLimit` | `30` | 走势查询最多回溯期数 |

## 数据来源与声明

- **榜单内容**：B 站「周刊虚拟歌手中文曲排行榜」，由 UP 主 **非洲のGUMI酱** 的周刊组制作。**内容版权归原作者及周刊组所有**。
- **数据接口**：本插件读取 `https://www.evocalrank.com/data` 提供的公开 JSON 数据。
- **本插件的定位**：仅做**数据展示与查询**，不存储、不转售、不修改原始榜单数据；不缓存超过 `cacheTtlMs` 指定的时长。
- **与原项目的关系**：本插件为第三方非官方工具，**与周刊组、非洲のGUMI酱、evocalrank.com 均无隶属或授权关系**。
- **使用建议**：请遵守上游站点的使用条款，控制请求频率（插件已内置 10 分钟缓存）。如原作者或周刊组认为本插件不妥，请联系删除。

> **注意**：上游数据接口 `www.evocalrank.com` 由第三方维护，其可用性不受本插件控制。若该域名无法访问，`vocaloid_rank` 与 `vocaloid_track` 会返回上游错误。

## 目录结构

```
dsh-vocaloid-weekly/
├── cordis.patch.yml   # 插件在 profile 中的注册与默认配置
├── icon.svg           # 插件图标
├── lib/
│   ├── index.js       # 宿主半入口：装配上游、路由、工具
│   ├── fetch.js       # 上游数据抓取与缓存
│   ├── routes.js      # 客户端读取数据的路由
│   ├── tools.js       # 两个工具的定义与输出结构
│   └── client.js      # 客户端界面（排行榜面板）
├── locale/
│   ├── zh.json        # 中文文案
│   └── en.json        # 英文文案
└── package.json
```

## 运行环境

- Node.js >= 20.11
- DeepSeek Harness >= 0.2.0-rc.1 < 0.3.0

## 许可

代码部分以 MIT 许可发布。**榜单数据与封面图的版权归原权利人所有**，不在本许可范围内。

## 致谢

- 榜单制作：**非洲のGUMI酱** 及周刊组
- 数据接口：evocalrank.com
- 平台：DeepSeek Harness
