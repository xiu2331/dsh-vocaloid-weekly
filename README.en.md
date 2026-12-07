# Vocaloid Weekly Chart · dsh-vocaloid-weekly

View the **"Weekly Vocaloid Chinese Song Ranking"** (中V周刊) from Bilibili directly inside DeepSeek Harness — rankings, position changes, play counts, comments, and Pickup picks. Updated every Sunday at 08:00 (UTC+8).

[简体中文](README.md) · [English]

---

## What is this

The "中V周刊" (Vocaloid Weekly Chart) is a Chinese-language Vocaloid song ranking produced by the weekly team of Bilibili creator **非洲のGUMI酱**. The main chart covers ranks 1–30, with a secondary chart for ranks 31–110. A new issue is released every Sunday.

This plugin brings that chart into DeepSeek Harness so you can query it in conversation:

- Rankings for any issue — main chart, secondary chart, or both
- A single track's position trend across recent issues
- Play, comment, favorite, like, and coin counts per track
- Position change versus the previous issue, plus Pickup status

## Tools

### `vocaloid_rank` — Query a chart

Fetch the full chart for one issue.

| Parameter | Type | Description |
| --- | --- | --- |
| `issue` | integer | Issue number, e.g. `745`. Omit for the latest issue |
| `scope` | string | `main` = ranks 1–30 (default), `second` = ranks 31–110, `all` = both |
| `limit` | integer | Max entries to return. Default 15, max 110 |

Returns: issue number, publish date, next issue time, collection window, video URL, and for each track its rank, rank delta, title, creator, play/comment/favorite/like/coin counts, and cover image.

### `vocaloid_track` — Track a song

Track one song's position across recent issues, matched by title keyword.

| Parameter | Type | Description |
| --- | --- | --- |
| `query` | string | Title keyword, e.g. `直到明天` (required) |
| `issues` | integer | How many past issues to check. Default 6, max 20 |

Returns: the matched title, plus its rank, delta, and key stats per issue.

## Installation

This plugin targets **DeepSeek Harness**.

```bash
# From your DSH profile directory
dsh plugin add dsh-vocaloid-weekly
```

Or place this repository in your plugin directory and add the following to your profile's `cordis.patch.yml`:

```yaml
- id: dsh-vocaloid-weekly
  config:
    upstream: https://www.evocalrank.com/data
    cacheTtlMs: 600000
    timeoutMs: 15000
    historyLimit: 30
```

### Options

| Key | Default | Description |
| --- | --- | --- |
| `upstream` | `https://www.evocalrank.com/data` | Data root URL |
| `cacheTtlMs` | `600000` (10 min) | Upstream response cache duration |
| `timeoutMs` | `15000` | Per-request timeout |
| `historyLimit` | `30` | Max issues to look back when tracking |

## Data source and disclaimer

- **Chart content**: The "Weekly Vocaloid Chinese Song Ranking" on Bilibili, produced by the weekly team of creator **非洲のGUMI酱**. **All content copyright belongs to the original authors and the weekly team.**
- **Data endpoint**: This plugin reads public JSON from `https://www.evocalrank.com/data`.
- **Scope of this plugin**: **Display and query only.** It does not store, resell, or modify the original chart data, and caches no longer than `cacheTtlMs`.
- **Relationship to the project**: This is an unofficial third-party tool with **no affiliation or authorization** from the weekly team, 非洲のGUMI酱, or evocalrank.com.
- **Usage**: Please respect the upstream site's terms and keep request rates low (a 10-minute cache is built in). If the original authors or the weekly team object to this plugin, it will be removed upon request.

> **Note**: The upstream endpoint `www.evocalrank.com` is maintained by a third party and its availability is outside this plugin's control. If the domain is unreachable, `vocaloid_rank` and `vocaloid_track` will return an upstream error.

## Layout

```
dsh-vocaloid-weekly/
├── cordis.patch.yml   # Plugin registration and default config in a profile
├── icon.svg           # Plugin icon
├── lib/
│   ├── index.js       # Host entry: wires upstream, routes, tools
│   ├── fetch.js       # Upstream fetching and caching
│   ├── routes.js      # Routes the client uses to read data
│   ├── tools.js       # Tool definitions and output schemas
│   └── client.js      # Client UI (chart panel)
├── locale/
│   ├── zh.json        # Chinese strings
│   └── en.json        # English strings
└── package.json
```

## Requirements

- Node.js >= 20.11
- DeepSeek Harness >= 0.2.0-rc.1 < 0.3.0

## License

Code is released under the MIT License. **Chart data and cover images remain the property of their respective rights holders** and are not covered by this license.

## Credits

- Chart production: **非洲のGUMI酱** and the weekly team
- Data endpoint: evocalrank.com
- Platform: DeepSeek Harness
