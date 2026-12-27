// ICPC Team Reference Document — Compact 25-page 2-column A4 Landscape Template
// Compile with: typst compile --root <repo-root> trd/pdf/main.typ public/downloads/icpc-trd.pdf

#let manifest = json("../manifest.json")
#let team-name = manifest.at("teamName", default: "ICPC Team")
#let build-date = if manifest.at("pdfUpdatedAt", default: "") != "" {
  manifest.at("pdfUpdatedAt")
} else {
  datetime.today().display("[year]-[month]-[day]")
}

#let sans-fonts = (
  "WenQuanYi Micro Hei",
  "Noto Sans CJK SC",
  "Microsoft YaHei",
  "PingFang SC",
  "DejaVu Sans",
)

#let mono-fonts = (
  "JetBrains Mono",
  "WenQuanYi Micro Hei Mono",
  "Consolas",
  "DejaVu Sans Mono",
)

#set document(
  title: team-name + " — ICPC Team Reference Document",
  author: team-name,
)

#set page(
  paper: "a4",
  flipped: true,
  margin: (top: 12mm, bottom: 8mm, left: 9mm, right: 9mm),
  columns: 2,
  header-ascent: 3mm,
  footer-descent: 2mm,
  header: context {
    let cur-page = here().page()
    let total-pages = counter(page).final().first()
    let markers = query(<trd-cat-marker>).filter(m => m.location().page() <= cur-page)
    let cur-cat = if markers.len() > 0 {
      markers.last().value.name
    } else {
      "目录与初始化小抄"
    }
    set text(font: sans-fonts, size: 6.8pt, fill: luma(80))
    grid(
      columns: (1fr, auto, 1fr),
      align: (left, center, right),
      [*#team-name* · #build-date],
      strong(cur-cat),
      [Page #cur-page / #total-pages],
    )
    v(-2.2mm)
    line(length: 100%, stroke: 0.45pt + luma(140))
  },
)

#set columns(gutter: 6mm)
#set text(font: sans-fonts, size: 6.8pt, lang: "zh", region: "cn", fill: luma(20))
#set par(leading: 0.48em, spacing: 0.45em, justify: false)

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
  lines.slice(i).join("\n")
}

// Render code with compact line numbers and Typst native C++ syntax highlighting
#show raw.where(block: true): it => {
  set text(font: mono-fonts, size: 6.35pt)
  block(
    width: 100%,
    inset: (x: 4pt, y: 3pt),
    stroke: (left: 1.5pt + rgb("#3b82f6"), rest: 0.35pt + luma(200)),
    fill: rgb("#fafafa"),
    breakable: true,
    it,
  )
}

#show raw.line: it => {
  box(width: 1.9em, align(right, text(fill: luma(145), size: 5.7pt, [#it.number])))
  h(0.55em)
  it.body
}

#let render-template-entry(entry) = {
  let src = read("../../" + entry.filePath)
  let clean-code = strip-std-header(src)
  let h-full = entry.hash.at("full", default: "")
  let chunks = entry.hash.at("chunks", default: ())
  let meta = entry.at("meta", default: (:))
  let guide = meta.at("guide", default: "")
  let notes = meta.at("notes", default: "")
  let reset = meta.at("reset", default: "")

  block(
    width: 100%,
    breakable: true,
    above: 4.5pt,
    below: 3pt,
    [
      // Compact grey header bar
      #block(
        width: 100%,
        breakable: false,
        fill: rgb("#eef2f7"),
        stroke: 0.45pt + rgb("#94a3b8"),
        inset: (x: 4.5pt, y: 2.8pt),
        [
          #grid(
            columns: (1fr, auto),
            column-gutter: 4pt,
            align: (left, right),
            [
              #box(
                fill: if entry.priority == "P0" { rgb("#be123c") } else if entry.priority == "P1" { rgb("#0369a1") } else { rgb("#6d28d9") },
                inset: (x: 3pt, y: 1pt),
                radius: 1pt,
                text(fill: white, size: 5.8pt, weight: "bold", entry.priority),
              )
              #h(3pt)
              #text(weight: "bold", size: 7.4pt, entry.name)
              #h(4pt)
              #text(fill: luma(75), size: 5.9pt)[
                T: #meta.at("time", default: "—") · S: #meta.at("space", default: "—") · #meta.at("indexing", default: "—") · #entry.lineCount L
              ]
            ],
            [
              #if h-full != "" {
                box(
                  fill: rgb("#0f172a"),
                  inset: (x: 3.5pt, y: 1.2pt),
                  radius: 1pt,
                  text(font: mono-fonts, fill: rgb("#38bdf8"), size: 6.1pt, weight: "bold", "#" + h-full),
                )
              }
            ],
          )
          #if chunks.len() > 0 {
            v(1.2pt)
            text(font: mono-fonts, size: 5.5pt, fill: luma(65))[
              分段 MD5: #chunks.map(c => c.at("label", default: "") + " L" + str(c.startLine) + "-" + str(c.endLine) + " #" + c.hash).join("  |  ")
            ]
          }
        ],
      )

      // Concise Chinese explanation + pitfall / reset note
      #if guide != "" or notes != "" or reset != "" {
        block(
          width: 100%,
          fill: rgb("#f8fafc"),
          stroke: (x: 0.35pt + luma(200), bottom: 0.35pt + luma(200)),
          inset: (x: 4.5pt, y: 2.2pt),
          [
            #if guide != "" {
              text(size: 6.2pt, fill: luma(35))[*讲解：*#guide]
            }
            #if reset != "" or notes != "" {
              if guide != "" { linebreak() }
              text(size: 5.95pt, fill: luma(75))[
                #if reset != "" { [*清空：*#reset#h(6pt)] }
                #if notes != "" { [*避坑：*#notes] }
              ]
            }
          ],
        )
      }

      #raw(clean-code, lang: "cpp", block: true)
    ],
  )
}

// Lightweight markdown-like renderer for TRD appendix quick sheets
#let render-appendix(entry) = {
  let content = read("../../" + entry.filePath).replace("\r\n", "\n")
  let lines = content.split("\n")
  let in-fence = false
  let fence-lang = ""
  let fence-buf = ()

  for line in lines {
    if line.starts-with("```") {
      if not in-fence {
        in-fence = true
        fence-lang = line.slice(3).trim()
        fence-buf = ()
      } else {
        raw(fence-buf.join("\n"), lang: if fence-lang == "" { none } else { fence-lang }, block: true)
        in-fence = false
        fence-lang = ""
        fence-buf = ()
      }
    } else if in-fence {
      fence-buf.push(line)
    } else if line.starts-with("# ") {
      v(2.5pt)
      text(size: 8.6pt, weight: "bold", fill: rgb("#0f172a"), line.slice(2))
      v(1pt)
      line(length: 100%, stroke: 0.6pt + rgb("#3b82f6"))
      v(1.5pt)
    } else if line.starts-with("## ") {
      v(2pt)
      text(size: 7.2pt, weight: "bold", fill: rgb("#0369a1"), line.slice(3))
      linebreak()
    } else if line.starts-with("> ") {
      block(
        width: 100%,
        inset: (x: 4pt, y: 1.8pt),
        fill: rgb("#fff7ed"),
        stroke: (left: 1.4pt + rgb("#f97316")),
        text(size: 6pt, fill: luma(55), line.slice(2)),
      )
    } else if line.starts-with("|") {
      text(font: mono-fonts, size: 5.7pt, fill: luma(45), line)
      linebreak()
    } else if line.trim() != "" {
      text(size: 6.2pt, fill: luma(35), line)
      linebreak()
    }
  }
}

// =======================
// Page 1: Title + Dynamic TOC + Front Init Sheet
// =======================
#block(
  width: 100%,
  fill: rgb("#0f172a"),
  inset: (x: 8pt, y: 6pt),
  radius: 1.5pt,
  [
    #text(fill: white, size: 12pt, weight: "bold")[#team-name · ICPC TRD]
    #h(6pt)
    #text(fill: rgb("#38bdf8"), size: 7pt, font: mono-fonts)[25-Page Compact Edition · C++20]
    #linebreak()
    #text(fill: rgb("#cbd5e1"), size: 6.2pt)[
      构建日期：#build-date · KACTL 校验命令：`cpp -dD -P -fpreprocessed file.cpp | tr -d '[:space:]' | md5sum | cut -c-6`
    ]
  ],
)

#v(3pt)
#text(size: 7.4pt, weight: "bold", fill: rgb("#0f172a"))[目录（动态页码）]
#v(1.5pt)

#let main-cats = manifest.categories.filter(c => not c.at("isAppendix", default: false))
#block(
  width: 100%,
  stroke: 0.4pt + luma(190),
  inset: (x: 5pt, y: 3.5pt),
  [
    #for cat in main-cats {
      let approved-in-cat = manifest.entries.filter(e => e.category == cat.id and e.status == "approved" and e.kind == "code")
      grid(
        columns: (1fr, auto, auto),
        column-gutter: 5pt,
        text(size: 6.4pt, weight: if approved-in-cat.len() > 0 { "bold" } else { "regular" }, fill: if approved-in-cat.len() > 0 { luma(15) } else { luma(125) }, cat.name),
        text(size: 5.9pt, fill: luma(100), [#approved-in-cat.len() 条]),
        context {
          let found = query(<trd-cat-marker>).filter(m => m.value.id == cat.id)
          if found.len() > 0 {
            text(font: mono-fonts, size: 6.1pt, weight: "bold", fill: rgb("#0369a1"), [p.#found.first().location().page()])
          } else {
            text(font: mono-fonts, size: 5.9pt, fill: luma(150), [—])
          }
        },
      )
    }
  ],
)

#let front-entries = manifest.entries.filter(e => e.id == "appendix/front-init" and e.status == "approved")
#if front-entries.len() > 0 {
  v(3pt)
  render-appendix(front-entries.first())
}

// =======================
// Main Sections (01 - 10)
// =======================
#for cat in main-cats {
  let cat-entries = manifest.entries.filter(e => e.category == cat.id and e.status == "approved" and e.kind == "code")
  if cat-entries.len() > 0 {
    pagebreak(weak: true)
    [#metadata((id: cat.id, name: cat.name)) <trd-cat-marker>]
    block(
      width: 100%,
      fill: rgb("#1e293b"),
      inset: (x: 5pt, y: 2.8pt),
      text(fill: white, size: 8pt, weight: "bold", cat.name + "（权重 " + str(cat.weight) + " 分）"),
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
  [#metadata((id: "appendix-back", name: "附录：末页救命速查表")) <trd-cat-marker>]
  for entry in back-entries {
    render-appendix(entry)
    v(3pt)
  }
}

// Document end marker for exact page count query
[#metadata("end") <trd-doc-end>]
