// Resume template — matches the HTML default layout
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
// 7.5in usable = 540pt. 6 cols, 5 gutters of 14pt = 70pt. Col = 78.33pt.
#let col-width = 80pt
#let gutter = baseline
#let content-width = 5 * col-width + 4 * gutter

// --- Page setup ---
// Gridlock needs text area height to be exact multiple of line-height.
// Letter = 792pt. 51 × 14pt = 714pt. margin.y = (792 - 714) / 2 = 39pt ≈ 0.542in
#let grid-margin-y = 0.25in
#let grid-margin-x = 0.25in

#show: it => {
  if page-height-input == "auto" {
    // Auto mode (for measuring): no gridlock, just basic setup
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
          let cols = (
            col-width,
            gutter,
            col-width,
            gutter,
            col-width,
            gutter,
            col-width,
            gutter,
            col-width,
            gutter,
            col-width,
          )
          let x = 0pt
          place(top + left, dx: x, line(start: (0pt, 0pt), end: (0pt, usable-height), stroke: 0.25pt + debug-color))
          for w in cols {
            x = x + w
            place(top + left, dx: x, line(start: (0pt, 0pt), end: (0pt, usable-height), stroke: 0.25pt + debug-color))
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

#let heading-size = baseline

// Section grid: heading in col 1, content in cols 2-6
#let section-grid(heading, content) = {
  grid(
    columns: (col-width, content-width),
    column-gutter: gutter,
    align(right, text(size: heading-size, weight: 600, heading)), content,
  )
}

// Bullet with hanging indent (bullet hangs left of text grid)
#let bullet-item(txt) = {
  pad(left: -9pt, grid(
    columns: (9pt, 1fr),
    text(size: body-size, "•"), txt,
  ))
}

// --- Header ---
#let info-width = 2 * col-width + gutter
#let contact-width = 2 * col-width + gutter
#grid(
  columns: (col-width, info-width, gutter, contact-width),
  column-gutter: gutter,
  [],
  {
    text(size: 14pt, weight: 600, profile.at("name", default: ""))
    if profile.at("headline", default: none) != none {
      linebreak()
      text(weight: 600, profile.at("headline"))
    }
    if profile.at("location", default: none) != none {
      linebreak()
      profile.at("location")
    }
  },
  [],
  {
    set text(size: body-size)
    if profile.at("phone", default: none) != none {
      [*Phone* #profile.at("phone")]
      linebreak()
    }
    if profile.at("email", default: none) != none {
      [*Email* #profile.at("email")]
      linebreak()
    }
    let links = profile.at("links", default: ())
    for l in links {
      let display = str(l.at("href")).replace(regex("^https?://"), "")
      [*#l.at("label")* #display]
      linebreak()
    }
  },
)

// --- Summary ---
#v(baseline)
#if profile.at("summary", default: none) != none {
  section-grid("Summary", profile.at("summary"))
  v(baseline)
}

// --- Experience ---
#if roles.len() > 0 {
  section-grid("Experience", {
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
  })
  v(baseline)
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
        if i > 0 { v(baseline) }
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

    section-grid("Skills", {
      grid(
        columns: (1fr, 1fr),
        column-gutter: gutter,
        render-col(col-a), render-col(col-b),
      )
    })
    v(baseline)
  }
}

// --- Recognition ---
#if recognition.len() > 0 {
  section-grid("Recognition", {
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
  })
  v(baseline)
}

// --- Education ---
#if education.len() > 0 {
  section-grid("Education", {
    for (i, e) in education.enumerate() {
      if i > 0 { v(0pt) }
      let parts = [#e.at("school") — #e.at("degree")]
      if e.at("year", default: none) != none {
        parts = [#parts · #str(e.at("year"))]
      }
      parts
      linebreak()
    }
  })
}
