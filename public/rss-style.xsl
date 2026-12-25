<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes" />

  <xsl:template match="/">
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>
          <xsl:value-of select="/rss/channel/title" /> · RSS 订阅源
        </title>
        <style>
          :root {
            --bg-canvas: #151621;
            --bg-surface: #1e2030;
            --bg-elevated: #272a3e;
            --border-subtle: #3d4260;
            --border-strong: #585f85;
            --text-primary: #f2efe9;
            --text-secondary: #cdc9c2;
            --text-muted: #8f93ad;
            --accent: #7ec8e3;
            --berry: #e88b9c;
            --gold: #f2cc8f;
            --sage: #98c1a9;
          }

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            min-height: 100vh;
            background-color: var(--bg-canvas);
            background-image:
              linear-gradient(to right, rgba(143, 147, 173, 0.1) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(143, 147, 173, 0.1) 1px, transparent 1px);
            background-size: 24px 24px;
            color: var(--text-primary);
            font-family: "Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
            line-height: 1.65;
          }

          .wrap {
            max-width: 54rem;
            margin: 0 auto;
            padding: 2.25rem 1.25rem 4rem;
          }

          .card {
            background: var(--bg-surface);
            border: 2px solid var(--border-strong);
            box-shadow: 4px 4px 0 #0a0b12;
            padding: 1.5rem;
          }

          .eyebrow {
            display: inline-block;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 0.72rem;
            letter-spacing: 0.08em;
            color: var(--accent);
            border: 1px solid var(--accent);
            background: rgba(126, 200, 227, 0.12);
            padding: 0.15rem 0.5rem;
            text-transform: uppercase;
          }

          h1 {
            margin: 0.75rem 0 0.45rem;
            font-size: 1.65rem;
            line-height: 1.3;
          }

          .desc {
            margin: 0;
            color: var(--text-secondary);
            font-size: 0.94rem;
          }

          .actions {
            display: flex;
            flex-wrap: wrap;
            gap: 0.65rem;
            margin-top: 1.25rem;
          }

          .btn {
            display: inline-flex;
            align-items: center;
            gap: 0.4rem;
            border: 2px solid var(--border-strong);
            background: var(--bg-elevated);
            color: var(--text-primary);
            padding: 0.45rem 0.9rem;
            font-size: 0.85rem;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            text-decoration: none;
            cursor: pointer;
            box-shadow: 2px 2px 0 #0a0b12;
            transition: transform 120ms ease, border-color 120ms ease, background-color 120ms ease;
          }

          .btn:hover {
            transform: translate(-1px, -1px);
            border-color: var(--accent);
          }

          .btn-primary {
            background: var(--accent);
            border-color: #f2efe9;
            color: #11121d;
            font-weight: 700;
          }

          .url-box {
            margin-top: 1rem;
            padding: 0.55rem 0.8rem;
            background: #10111b;
            border: 1px solid var(--border-subtle);
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 0.8rem;
            color: var(--gold);
            word-break: break-all;
          }

          .section-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin: 2rem 0 0.85rem;
            padding-bottom: 0.45rem;
            border-bottom: 2px solid var(--border-subtle);
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 0.82rem;
            color: var(--text-muted);
          }

          .list {
            display: grid;
            gap: 0.85rem;
          }

          .item {
            display: block;
            background: var(--bg-surface);
            border: 2px solid var(--border-subtle);
            box-shadow: 3px 3px 0 #0a0b12;
            padding: 1rem 1.2rem;
            text-decoration: none;
            color: inherit;
            transition: transform 140ms ease, border-color 140ms ease;
          }

          .item:hover {
            transform: translate(-2px, -2px);
            border-color: var(--accent);
          }

          .item-meta {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.55rem;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 0.72rem;
            color: var(--text-muted);
            margin-bottom: 0.35rem;
          }

          .badge {
            border: 1px solid var(--border-strong);
            background: var(--bg-elevated);
            color: var(--berry);
            padding: 0.08rem 0.42rem;
          }

          .item-title {
            margin: 0;
            font-size: 1.05rem;
            font-weight: 700;
            color: var(--text-primary);
          }

          .item:hover .item-title {
            color: var(--accent);
          }

          .item-desc {
            margin: 0.35rem 0 0;
            font-size: 0.88rem;
            color: var(--text-secondary);
          }

          .note {
            margin-top: 2rem;
            text-align: center;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 0.75rem;
            color: var(--text-muted);
          }
        </style>
      </head>
      <body>
        <div class="wrap">
          <section class="card">
            <span class="eyebrow">RSS 2.0 FEED · 订阅源</span>
            <h1>
              <xsl:value-of select="/rss/channel/title" />
            </h1>
            <p class="desc">
              这是一个标准的 <strong>RSS 2.0 订阅源</strong>（不是网页报错哦）。
              把下方地址复制到 Follow、Feedly、Inoreader、NetNewsWire 或任意 RSS 阅读器中，即可自动获取本站文章更新。
            </p>
            <div class="url-box" id="feed-url">
              <xsl:value-of select="/rss/channel/link" />rss.xml
            </div>
            <div class="actions">
              <button type="button" class="btn btn-primary" id="copy-feed-btn">
                一键复制订阅地址
              </button>
              <a class="btn">
                <xsl:attribute name="href">
                  <xsl:value-of select="/rss/channel/link" />
                </xsl:attribute>
                ← 返回博客首页
              </a>
            </div>
          </section>

          <div class="section-head">
            <span>LATEST ENTRIES · 最新收录条目</span>
            <span>
              <xsl:value-of select="count(/rss/channel/item)" /> 篇
            </span>
          </div>

          <div class="list">
            <xsl:for-each select="/rss/channel/item">
              <a class="item">
                <xsl:attribute name="href">
                  <xsl:value-of select="link" />
                </xsl:attribute>
                <div class="item-meta">
                  <span class="badge">
                    <xsl:value-of select="category" />
                  </span>
                  <span>
                    <xsl:value-of select="pubDate" />
                  </span>
                </div>
                <h2 class="item-title">
                  <xsl:value-of select="title" />
                </h2>
                <p class="item-desc">
                  <xsl:value-of select="description" />
                </p>
              </a>
            </xsl:for-each>
          </div>

          <p class="note">
            SHIMEJI × GLT × CELESTE · 原始 XML 仍完整保留，RSS 阅读器可直接解析本地址
          </p>
        </div>

        <script>
          (function () {
            var urlEl = document.getElementById('feed-url');
            var btn = document.getElementById('copy-feed-btn');
            var feedUrl = window.location.href;
            if (urlEl) urlEl.textContent = feedUrl;
            if (btn) {
              btn.addEventListener('click', function () {
                var done = function () {
                  btn.textContent = '已复制订阅地址 ✓';
                  setTimeout(function () {
                    btn.textContent = '一键复制订阅地址';
                  }, 1800);
                };
                if (navigator.clipboard &amp;&amp; navigator.clipboard.writeText) {
                  navigator.clipboard.writeText(feedUrl).then(done).catch(function () {
                    window.prompt('复制以下 RSS 地址：', feedUrl);
                  });
                } else {
                  window.prompt('复制以下 RSS 地址：', feedUrl);
                }
              });
            }
          })();
        </script>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
