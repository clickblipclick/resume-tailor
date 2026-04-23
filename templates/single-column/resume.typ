// Resume template — single-column layout, gridlock baseline grid
#import "@preview/gridlock:0.4.0": *

#let data-path = sys.inputs.at("data")
#let page-height-input = sys.inputs.at("pageHeight", default: "letter")
#let show-grid = sys.inputs.at("showGrid", default: "false") == "true"

#let data = json(data-path)
#let profile = data.at("profile")
#let roles = data.at("roles", default: ())
#let skills = data.at("skills", default: ())
#let skill-groups = data.at("skillGroups", default: none)
#let education = data.at("education", default: ())
#let recognition = data.at("recognition", default: ())

// --- Typography ---
#let body-size = 9pt
#let baseline = 14pt
#let leading = baseline - body-size

// Date formatting helper
#let format-date(d) = {
  if d == none or d == "" { return "" }
  let s = str(d)
  if s == "present" or s == "Present" { return "Present" }
  let parts = s.split("-")
  if parts.len() < 2 { return s }
  let months = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
  let month-idx = int(parts.at(1)) - 1
  months.at(month-idx) + " " + parts.at(0)
}

// --- Grid constants ---
#let gutter = baseline
#let grid-margin-y = 0.25in
#let grid-margin-x = 0.5in
#let content-width = 8.5in - 2 * grid-margin-x

// --- Page setup ---
#show: it => {
  if page-height-input == "auto" {
    set page(width: 8.5in, height: auto, margin: (x: grid-margin-x, y: grid-margin-y))
    set text(font: "Inter", size: body-size, fill: rgb("#261e28"))
    set par(leading: leading, first-line-indent: 0pt)
    set block(spacing: leading)
    it
  } else {
    show: gridlock.with(
      paper: "us-letter",
      margin: (y: grid-margin-y, x: grid-margin-x),
      font-size: body-size,
      line-height: baseline,
    )
    set text(font: "Inter", fill: rgb("#261e28"))
    set par(first-line-indent: 0pt, justify: false)
    if show-grid {
      set page(background: {
        let debug-color = rgb("#dddddd")
        let usable-width = 8.5in - 2 * grid-margin-x
        let usable-height = 51 * baseline
        place(top + left, dx: grid-margin-x, dy: grid-margin-y, {
          let y = 0pt
          while y <= usable-height {
            place(top + left, dy: y, line(length: usable-width, stroke: 0.25pt + debug-color))
            y = y + baseline
          }
        })
      })
      it
    } else {
      it
    }
  }
}

// --- Layout helpers ---

#let accent = rgb("#43094e")

#let section-heading(title) = {
  v(baseline)
  text(size: 10pt, weight: 600, fill: accent, upper(title))
  linebreak()
}

// Bullet with hanging indent
#let bullet-item(txt) = {
  pad(left: -9pt, grid(
    columns: (9pt, 1fr),
    text(size: body-size, "•"), txt,
  ))
}

// --- Header ---
#grid(
  columns: (1fr, auto),
  {
    text(size: 14pt, weight: 600, profile.at("name", default: ""))
    if profile.at("headline", default: none) != none {
      linebreak()
      text(weight: 600, fill: accent, profile.at("headline"))
    }
    if profile.at("location", default: none) != none {
      linebreak()
      profile.at("location")
    }
  },
  {
    set text(size: body-size)
    set align(right)
    if profile.at("phone", default: none) != none {
      profile.at("phone")
      linebreak()
    }
    if profile.at("email", default: none) != none {
      profile.at("email")
      linebreak()
    }
    let links = profile.at("links", default: ())
    for l in links {
      let display = str(l.at("href")).replace(regex("^https?://"), "")
      display
      linebreak()
    }
  },
)

// --- Summary ---
#v(baseline)
#if profile.at("summary", default: none) != none {
  profile.at("summary")
}

// --- Experience ---
#if roles.len() > 0 {
  section-heading("Experience")
  for (i, role) in roles.enumerate() {
    if i > 0 { v(leading) }
    let left-part = [*#role.at("company")* • #role.at("title")]
    let location-part = if role.at("location", default: none) != none { role.at("location") + " • " } else { "" }
    let dates = (
      location-part + format-date(role.at("start", default: "")) + " – " + format-date(role.at("end", default: ""))
    )
    grid(
      columns: (1fr, auto),
      text(size: 10pt, weight: 300, left-part), text(size: 10pt, weight: 300, fill: rgb("#5d5161"), dates),
    )
    let bullets = role.at("bullets", default: ())
    if bullets.len() > 0 {
      for b in bullets {
        bullet-item(b.at("text"))
      }
    }
  }
}

// --- Skills ---
#{
  let groups = if skill-groups != none { skill-groups } else {
    let cat-map = (:)
    for s in skills {
      let cat = s.at("category", default: "Other")
      let label = upper(cat.first()) + cat.slice(1)
      if label not in cat-map { cat-map.insert(label, ()) }
      cat-map.at(label).push(s)
    }
    let result = ()
    for (label, list) in cat-map {
      result.push((label: label, list: list))
    }
    result
  }

  if groups != none and groups.len() > 0 {
    section-heading("Skills")

    let col-a = ()
    let col-b = ()
    let weight-a = 0
    let weight-b = 0
    for g in groups {
      if weight-a <= weight-b {
        col-a.push(g)
        weight-a += 1 + g.at("list").len()
      } else {
        col-b.push(g)
        weight-b += 1 + g.at("list").len()
      }
    }

    let render-col(col) = {
      for (i, g) in col.enumerate() {
        if i > 0 { v(leading) }
        text(weight: 600, g.at("label"))
        linebreak()
        let items = g.at("list")
        for (j, s) in items.enumerate() {
          let name = s.at("name")
          if s.at("proper", default: true) == false and j > 0 {
            name = lower(name.first()) + name.slice(1)
          }
          if j > 0 { [, ] }
          name
        }
      }
    }

    grid(
      columns: (1fr, 1fr),
      column-gutter: gutter,
      render-col(col-a), render-col(col-b),
    )
  }
}

// --- Recognition ---
#if recognition.len() > 0 {
  section-heading("Recognition")
  for (i, r) in recognition.enumerate() {
    if i > 0 { v(0pt) }
    let parts = [*#r.at("title")*]
    if r.at("description", default: none) != none {
      parts = [#parts — #r.at("description")]
    }
    if r.at("year", default: none) != none {
      parts = [#parts, #str(r.at("year"))]
    }
    parts
    linebreak()
  }
}

// --- Education ---
#if education.len() > 0 {
  section-heading("Education")
  for (i, e) in education.enumerate() {
    if i > 0 { v(0pt) }
    let parts = [#e.at("school") — #e.at("degree")]
    if e.at("year", default: none) != none {
      parts = [#parts · #str(e.at("year"))]
    }
    parts
    linebreak()
  }
}
