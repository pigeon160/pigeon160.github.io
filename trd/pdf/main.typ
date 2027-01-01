// ICPC Team Reference Document — Comfortable A4 Portrait 2-Column KACTL Print Edition
// Compile with: typst compile --root <repo-root> trd/pdf/main.typ public/downloads/icpc-trd.pdf

#let manifest = json("../manifest.json")
#let team-name = manifest.at("teamName", default: "ICPC Team")
#let build-date = if manifest.at("pdfUpdatedAt", default: "") != "" {
  manifest.at("pdfUpdatedAt")
} else {
  datetime.today().display("[year]-[month]-[day]")
}

// Narrow, crisp monospace for portrait 2-column readability
#let sans-fonts = ("Ubuntu Sans", "WenQuanYi Micro Hei", "DejaVu Sans")
#let mono-fonts = ("Ubuntu Sans Mono", "Ubuntu Mono", "WenQuanYi Micro Hei Mono")

#let page-w = 210mm
#let page-h = 297mm
#let m-top = 12mm
#let m-bottom = 9mm
#let m-left = 12mm
#let m-right = 8mm
#let col-gutter = 5.5mm
#let col-w = (page-w - m-left - m-right - col-gutter) / 2
#let sep-x = m-left + col-w + col-gutter / 2

#set document(
  title: team-name + " — ICPC Team Reference Document",
  author: team-name,
)

#set page(
  paper: "a4",
  flipped: false,
  margin: (top: m-top, bottom: m-bottom, left: m-left, right: m-right),
  columns: 2,
  header-ascent: 2.8mm,
  footer-descent: 2mm,
  background: context {
    let p = here().page()
    let y0 = if p == 1 { 25.5mm } else { m-top }
    let rule-len = page-h - m-bottom - y0
    if rule-len > 0mm {
      place(
        top + left,
        dx: sep-x,
        dy: y0,
        line(start: (0pt, 0pt), end: (0pt, rule-len), stroke: 0.35pt + luma(210)),
      )
    }
  },
  header: context {
    let cur-page = here().page()
    let total-pages = counter(page).final().first()
    let markers = query(<trd-cat-marker>).filter(m => m.location().page() <= cur-page)
    let cur-cat = if markers.len() > 0 {
      markers.last().value.name
    } else {
      "目录与初始化速查"
    }
    set text(font: sans-fonts, size: 7pt, fill: luma(65))
    stack(
      dir: ttb,
      spacing: 2pt,
      grid(
        columns: (1fr, auto, 1fr),
        align: (left + bottom, center + bottom, right + bottom),
        [*#team-name*#h(4pt)#text(fill: luma(125), size: 6.2pt)[#build-date]],
        text(weight: "bold", fill: luma(25), cur-cat),
        text(font: mono-fonts, size: 6.6pt)[#cur-page / #total-pages],
      ),
      line(length: 100%, stroke: 0.5pt + luma(120)),
    )
  },
)

#set columns(gutter: col-gutter)
#set text(font: sans-fonts, size: 6.4pt, lang: "zh", region: "cn", fill: luma(18))
#set par(leading: 0.55em, spacing: 0.38em, justify: false)

// Strip leading consecutive `// @...` metadata header lines (plus one blank line)
#let strip-std-header(src) = {
  let lines = src.replace("\r\n", "\n").split("\n")
  let i = 0
  while i < lines.len() and lines.at(i).starts-with("// @") {
    i += 1
  }
  if i > 0 and i < lines.len() and lines.at(i).trim() == "" {
    i += 1
  }
  lines.slice(i).join("\n").trim(at: end)
}

// Inline markdown helpers: supports **bold** and `code` cleanly (nested safe)
#let render-code-inline(s) = {
  let parts = s.split("`")
  for (i, part) in parts.enumerate() {
    if calc.odd(i) {
      box(
        fill: luma(240),
        inset: (x: 1.8pt, y: 0.5pt),
        radius: 1pt,
        text(font: mono-fonts, size: 0.94em, fill: luma(15), part),
      )
    } else if part != "" {
      part
    }
  }
}

#let render-inline(s) = {
  let parts = s.split("**")
  for (i, part) in parts.enumerate() {
    if calc.odd(i) {
      strong(render-code-inline(part))
    } else if part != "" {
      render-code-inline(part)
    }
  }
}

// Clean white-paper KACTL code styling with exact hanging indent and non-collapsing blank lines
#show raw.where(block: true): it => {
  set text(font: mono-fonts, size: 6.3pt)
  set par(leading: 0.42em, spacing: 0pt)
  show raw.line: ln => box(
    width: 100%,
    pad(
      left: 2.05em,
      {
        place(top + left, dx: -2.05em, box(width: 1.55em, align(right, text(fill: luma(155), size: 5.2pt, font: mono-fonts, [#ln.number]))))
        if ln.text.trim() == "" {
          box(height: 0.92em, width: 0pt)
        } else {
          ln.body
        }
      },
    ),
  )
  block(
    width: 100%,
    inset: (top: 2pt, bottom: 1.2pt, left: 0pt, right: 0pt),
    breakable: true,
    above: 0pt,
    below: 0pt,
    it,
  )
}

// KACTL-style comfortable 2-column entry header + clear Chinese guide + white-paper code
#let render-template-entry(entry) = {
  let src = read("../../" + entry.filePath)
  let clean-code = strip-std-header(src)
  let h-full = entry.hash.at("full", default: "")
  let chunks = entry.hash.at("chunks", default: ())
  let meta = entry.at("meta", default: (:))
  let guide = meta.at("guide", default: "")
  let notes = meta.at("notes", default: "")
  let reset = meta.at("reset", default: "")
  let time = meta.at("time", default: "")
  let idx = meta.at("indexing", default: "")

  block(
    width: 100%,
    breakable: true,
    above: 7pt,
    below: 3.5pt,
    [
      // Keep heading + notes attached to the first lines of code (zero orphaned headers)
      #block(
        width: 100%,
        breakable: false,
        sticky: true,
        above: 0pt,
        below: 2pt,
        [
          #metadata((id: entry.id)) <trd-entry-marker>
          #grid(
            columns: (1fr, auto),
            column-gutter: 4pt,
            align: (left + bottom, right + bottom),
            [
              #text(weight: "bold", size: 7.6pt, fill: luma(8), entry.name)
              #h(3pt)
              #text(
                size: 5.8pt,
                font: mono-fonts,
                fill: if entry.priority == "P0" { rgb("#9f1239") } else if entry.priority == "P1" { rgb("#075985") } else { luma(110) },
                "[" + entry.priority + "]",
              )
            ],
            [
              #text(font: mono-fonts, size: 5.8pt, fill: luma(85))[#entry.lineCount L#if h-full != "" [ · *#h-full*]]
            ],
          )
          #v(1pt)
          #line(length: 100%, stroke: 0.35pt + luma(145))
          #v(1.5pt)
          #if time != "" or idx != "" {
            par(leading: 0.56em, spacing: 0pt, text(size: 5.7pt, fill: luma(85))[
              #if time != "" [T: #time]
              #if time != "" and idx != "" and idx != "—" [ · ]
              #if idx != "" and idx != "—" [#idx]
              #if chunks.len() > 0 [ · #text(font: mono-fonts, size: 5.3pt)[分段: #chunks.map(c => c.at("label", default: "") + "(" + str(c.at("codeStartLine", default: c.startLine)) + "-" + str(c.at("codeEndLine", default: c.endLine)) + ") " + c.hash).join(" / ")]]
            ])
            v(1.6pt)
          } else if chunks.len() > 0 {
            par(leading: 0.56em, spacing: 0pt, text(font: mono-fonts, size: 5.3pt, fill: luma(85))[
              分段: #chunks.map(c => c.at("label", default: "") + "(" + str(c.at("codeStartLine", default: c.startLine)) + "-" + str(c.at("codeEndLine", default: c.endLine)) + ") " + c.hash).join(" / ")
            ])
            v(1.6pt)
          }
          #if guide != "" {
            par(leading: 0.65em, spacing: 0pt, text(size: 6.4pt, fill: luma(30))[#guide])
            v(1.6pt)
          }
          #if reset != "" or notes != "" {
            par(leading: 0.62em, spacing: 0pt, text(size: 6pt, fill: luma(75))[
              #if reset != "" [*清空* #reset]
              #if reset != "" and notes != "" [ · ]
              #if notes != "" [*注* #notes]
            ])
          }
        ],
      )
      #raw(clean-code, lang: "cpp", block: true)
    ],
  )
}

// Parse one markdown table row into trimmed cell strings
#let parse-table-row(ln) = {
  let s = ln.trim()
  if s.starts-with("|") { s = s.slice(1) }
  if s.ends-with("|") { s = s.slice(0, s.len() - 1) }
  s.split("|").map(c => c.trim())
}

#let is-sep-row(cells) = {
  cells.len() > 0 and cells.all(c => c.replace("-", "").replace(":", "").trim() == "")
}

#let flush-table(rows) = {
  let data-rows = ()
  for r in rows {
    let cells = parse-table-row(r)
    if not is-sep-row(cells) {
      data-rows.push(cells)
    }
  }
  if data-rows.len() == 0 { return [] }
  let ncols = calc.max(..data-rows.map(r => r.len()))
  let flat = ()
  for (ri, r) in data-rows.enumerate() {
    for ci in range(ncols) {
      let cell = if ci < r.len() { r.at(ci) } else { "" }
      flat.push(if ri == 0 { strong(render-inline(cell)) } else { render-inline(cell) })
    }
  }
  v(2pt)
  block(
    width: 100%,
    breakable: false,
    {
      set text(size: 5.8pt)
      table(
        columns: (auto,) * ncols,
        stroke: 0.35pt + luma(185),
        inset: (x: 3pt, y: 2pt),
        fill: (_, row) => if row == 0 { luma(242) } else { none },
        align: left + horizon,
        ..flat,
      )
    },
  )
  v(2pt)
}

// Full lightweight markdown renderer for TRD appendix quick sheets
#let render-appendix(entry) = {
  let content = read("../../" + entry.filePath).replace("\r\n", "\n")
  let lines = content.split("\n")
  let in-fence = false
  let fence-lang = ""
  let fence-buf = ()
  let table-buf = ()

  for ln in lines {
    if ln.starts-with("```") {
      if table-buf.len() > 0 {
        flush-table(table-buf)
        table-buf = ()
      }
      if not in-fence {
        in-fence = true
        fence-lang = ln.slice(3).trim()
        fence-buf = ()
      } else {
        block(
          width: 100%,
          stroke: (left: 0.8pt + luma(190)),
          inset: (left: 3pt, top: 1pt, bottom: 1pt),
          above: 2pt,
          below: 3pt,
          raw(fence-buf.join("\n"), lang: if fence-lang == "" { none } else { fence-lang }, block: true),
        )
        in-fence = false
        fence-lang = ""
        fence-buf = ()
      }
    } else if in-fence {
      fence-buf.push(ln)
    } else if ln.trim().starts-with("|") {
      table-buf.push(ln)
    } else {
      if table-buf.len() > 0 {
        flush-table(table-buf)
        table-buf = ()
      }
      if ln.starts-with("# ") {
        v(3.5pt)
        block(
          width: 100%,
          breakable: false,
          sticky: true,
          [
            #text(size: 8.4pt, weight: "bold", fill: luma(10), render-inline(ln.slice(2)))
            #v(0.9pt)
            #line(length: 100%, stroke: 0.7pt + luma(35))
          ],
        )
        v(1.4pt)
      } else if ln.starts-with("## ") {
        v(2.6pt)
        block(
          width: 100%,
          breakable: false,
          sticky: true,
          text(size: 7pt, weight: "bold", fill: rgb("#0f172a"), render-inline(ln.slice(3))),
        )
        v(0.9pt)
      } else if ln.starts-with("> ") {
        block(
          width: 100%,
          inset: (left: 4.5pt, y: 1.8pt),
          stroke: (left: 1.3pt + luma(140)),
          par(leading: 0.58em, text(size: 6pt, fill: luma(60), render-inline(ln.slice(2)))),
        )
        v(1.4pt)
      } else if ln.trim() != "" {
        par(leading: 0.6em, spacing: 1.4pt, text(size: 6.2pt, fill: luma(32), render-inline(ln)))
      }
    }
  }
  if table-buf.len() > 0 {
    flush-table(table-buf)
  }
}

// =======================
// Front Matter: Full-width Masthead + Comfortable 2-column Full TOC + Front Init
// =======================
#let main-cats = manifest.categories.filter(c => not c.at("isAppendix", default: false))
#let code-count = manifest.entries.filter(e => e.status == "approved" and e.kind == "code").len()

#place(top + left, scope: "parent", float: true)[
  #text(size: 12pt, weight: "bold", fill: luma(10))[#team-name · ICPC Team Reference Document]
  #linebreak()
  #grid(
    columns: (1fr, auto),
    align: (left + bottom, right + bottom),
    text(size: 6.2pt, fill: luma(95))[C++20 · A4 Portrait 2-Col · #code-count 份模板 · #build-date],
    text(font: mono-fonts, size: 5.1pt, fill: luma(75))[h f.cpp [l1 l2] → MD5[:6]],
  )
  #v(1.5pt)
  #line(length: 100%, stroke: 0.9pt + luma(20))
  #v(3pt)
]

// Full 184-entry comfortable TOC with exact dynamic page numbers
#context {
  let page-map = (:)
  for m in query(<trd-entry-marker>) {
    page-map.insert(m.value.id, m.location().page())
  }
  let cat-map = (:)
  for m in query(<trd-cat-marker>) {
    cat-map.insert(m.value.id, m.location().page())
  }
  set par(leading: 0.35em, spacing: 0pt)

  for cat in main-cats {
    let entries-in-cat = manifest.entries.filter(e => e.category == cat.id and e.status == "approved" and e.kind == "code")
    if entries-in-cat.len() > 0 {
      let cp = cat-map.at(cat.id, default: none)
      block(
        width: 100%,
        breakable: false,
        sticky: true,
        above: 3.4pt,
        below: 1.2pt,
        [
          #grid(
            columns: (1fr, auto),
            align: (left + bottom, right + bottom),
            text(size: 6.8pt, weight: "bold", fill: luma(8))[#cat.name #text(weight: "regular", size: 5.7pt, fill: luma(120))[（#entries-in-cat.len()）]],
            text(font: mono-fonts, size: 6.1pt, weight: "bold", fill: luma(20))[#if cp != none [p.#cp] else [—]],
          )
          #v(1.1pt)
          #line(length: 100%, stroke: 0.4pt + luma(90))
        ],
      )
      for e in entries-in-cat {
        let ep = page-map.at(e.id, default: none)
        let short-name = e.name.split("（").first().trim()
        let p-color = if e.priority == "P0" { rgb("#9f1239") } else if e.priority == "P1" { rgb("#075985") } else { luma(120) }
        grid(
          columns: (1fr, auto, auto),
          column-gutter: 3.5pt,
          align: (left + horizon, right + horizon, right + horizon),
          box(
            height: 7.1pt,
            clip: true,
            align(left + horizon, text(size: 5.8pt, fill: if e.priority == "P0" { luma(12) } else { luma(48) }, weight: if e.priority == "P0" { "bold" } else { "regular" }, short-name)),
          ),
          text(font: mono-fonts, size: 5pt, fill: p-color, e.priority),
          box(
            width: 1.65em,
            align(right, text(font: mono-fonts, size: 5.5pt, fill: luma(60), if ep != none { str(ep) } else { "—" })),
          ),
        )
      }
    }
  }

  let back-p = cat-map.at("appendix-back", default: none)
  block(
    width: 100%,
    breakable: false,
    above: 6pt,
    below: 0pt,
    [
      #grid(
        columns: (1fr, auto),
        align: (left + bottom, right + bottom),
        text(size: 7.2pt, weight: "bold", fill: luma(8))[附录：末页救命速查表 #text(weight: "regular", size: 6.1pt, fill: luma(120))[（2）]],
        text(font: mono-fonts, size: 6.5pt, weight: "bold", fill: luma(20))[#if back-p != none [p.#back-p] else [—]],
      )
      #v(1.4pt)
      #line(length: 100%, stroke: 0.4pt + luma(90))
      #v(1.5pt)
      #text(size: 6.2pt, fill: luma(55))[日期与数学结论（儒略日 / 皮克 / Border / 反素数 / NTT 模数） · C++20/STL 与高危雷区]
    ],
  )
}

// Front init quick sheet + team C++20 conventions (clean page 2 start, zero split snippet)
#pagebreak()
#let front-entries = manifest.entries.filter(e => e.id == "appendix/front-init" and e.status == "approved")
#if front-entries.len() > 0 {
  render-appendix(front-entries.first())
}

#v(8pt)
#colbreak()
#block(
  width: 100%,
  breakable: false,
  {
    set text(size: 6.6pt, fill: luma(40))
    set par(leading: 0.65em, spacing: 2.2pt)
    text(size: 7.6pt, weight: "bold", fill: luma(10))[队内 C++20 约定与校验]
    v(1pt)
    line(length: 100%, stroke: 0.6pt + luma(100))
    v(2pt)
    list(
      tight: true,
      [64 位整数统一用 `ll`，严禁 `#define int long long`。],
      [默认 `1-based`（图/树/数据结构）；多测优先构造新实例防漏清空。],
      [禁 `explicit` / `mutable` / 模板默认 lambda；省略头默认含 `bits/stdc++.h` + `using namespace std;`。],
      [标题栏右侧 `6 位十六进制` 为 KACTL 无空白无注释 MD5；`>60` 行全家桶附分段哈希。],
      [敲完任意板子立即跑 `h foo.cpp` 核对；错位先查分段哈希定位。],
      [目录加粗红标为 `P0` 核心（全队必会），蓝标 `P1`，灰标 `P2`。],
    )
  },
)

// =======================
// Main Sections (01 - 10) — roomy 2-column continuous flow with thin center divider
// =======================
#pagebreak(weak: true)
#for cat in main-cats {
  let cat-entries = manifest.entries.filter(e => e.category == cat.id and e.status == "approved" and e.kind == "code")
  if cat-entries.len() > 0 {
    block(
      width: 100%,
      breakable: false,
      sticky: true,
      above: 9pt,
      below: 2.5pt,
      [
        #metadata((id: cat.id, name: cat.name)) <trd-cat-marker>
        #text(size: 9.2pt, weight: "bold", fill: luma(8), cat.name)
        #h(5pt)
        #text(size: 6pt, fill: luma(110))[#cat-entries.len() 条 · 权重 #cat.weight]
        #v(0.9pt)
        #line(length: 100%, stroke: 0.85pt + luma(20))
      ],
    )
    for entry in cat-entries {
      render-template-entry(entry)
    }
  }
}

// =======================
// Back Appendix Quick Reference Sheets
// =======================
#let back-entries = manifest.entries.filter(e => e.kind == "appendix" and e.id != "appendix/front-init" and e.status == "approved")
#if back-entries.len() > 0 {
  pagebreak(weak: true)
  block(
    width: 100%,
    breakable: false,
    sticky: true,
    above: 0pt,
    below: 3.5pt,
    [
      #metadata((id: "appendix-back", name: "附录：末页救命速查表")) <trd-cat-marker>
      #text(size: 9.2pt, weight: "bold", fill: luma(8))[附录：末页救命速查表]
      #v(0.9pt)
      #line(length: 100%, stroke: 0.85pt + luma(20))
    ],
  )
  for entry in back-entries {
    render-appendix(entry)
    v(4pt)
  }
}

// Document end marker and exact page stats for build-pdf.ts query
#place(top + left)[
  #metadata("end") <trd-doc-end>
  #context {
    let total = counter(page).final().first()
    let items = query(<trd-cat-marker>).map(m => (
      id: m.value.id,
      name: m.value.name,
      startPage: m.location().page(),
    ))
    [#metadata((total: total, categories: items)) <trd-stats>]
  }
]
