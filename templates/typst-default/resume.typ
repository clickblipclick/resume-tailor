// Resume template — matches the HTML default layout
#let data-path = sys.inputs.at("data")
#let page-height-input = sys.inputs.at("pageHeight", default: "letter")

#let data = json(data-path)
#let profile = data.at("profile")
#let roles = data.at("roles", default: ())
#let skills = data.at("skills", default: ())
#let skill-groups = data.at("skillGroups", default: none)
#let education = data.at("education", default: ())
#let recognition = data.at("recognition", default: ())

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

// Page setup
#set page(
  paper: "us-letter",
  margin: 0.5in,
  height: if page-height-input == "auto" { auto } else { 11in },
)

#set text(
  font: "Inter",
  size: 9pt,
  fill: rgb("#261e28"),
)

#set par(leading: 3pt) // 9pt text + 3pt leading = 12pt line height

// Disable paragraph indent
#set par(first-line-indent: 0pt)

// Section heading style
#let section-heading(title) = {
  align(right, text(size: 12pt, weight: 600, title))
}

// Main grid: 1fr for section heading column, 5fr for content
#let section-grid(heading, content) = {
  grid(
    columns: (1fr, 5fr),
    column-gutter: 12pt,
    align(right, text(size: 12pt, weight: 600, heading)),
    content,
  )
}

// Header
#grid(
  columns: (1fr, 5fr),
  column-gutter: 12pt,
  [], // empty left column
  grid(
    columns: (1fr, 1fr),
    column-gutter: 12pt,
    {
      // Info: name + headline + location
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
    {
      // Contact info
      set text(size: 9pt)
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
  ),
)

#v(12pt)

// Summary
#if profile.at("summary", default: none) != none {
  section-grid("Summary", profile.at("summary"))
  v(12pt)
}

// Experience
#if roles.len() > 0 {
  section-grid("Experience", {
    for (i, role) in roles.enumerate() {
      if i > 0 { v(12pt) }
      // Header line: company + title on left, dates on right
      let left-part = [*#role.at("company")* • #role.at("title")]
      let location-part = if role.at("location", default: none) != none { role.at("location") + " • " } else { "" }
      let dates = location-part + format-date(role.at("start", default: "")) + " – " + format-date(role.at("end", default: ""))
      grid(
        columns: (1fr, auto),
        text(size: 10pt, weight: 300, left-part),
        text(size: 10pt, weight: 300, fill: rgb("#5d5161"), dates),
      )
      // Bullets
      let bullets = role.at("bullets", default: ())
      if bullets.len() > 0 {
        for b in bullets {
          v(1pt)
          grid(
            columns: (9pt, 1fr),
            column-gutter: 3pt,
            text(size: 9pt, "•"),
            b.at("text"),
          )
        }
      }
    }
  })
  v(12pt)
}

// Skills
#{
  let groups = if skill-groups != none { skill-groups } else {
    // Group skills by category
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
    // Balance into two columns by weight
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
        if i > 0 { v(12pt) }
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
        column-gutter: 12pt,
        render-col(col-a),
        render-col(col-b),
      )
    })
    v(12pt)
  }
}

// Recognition
#if recognition.len() > 0 {
  section-grid("Recognition", {
    for (i, r) in recognition.enumerate() {
      if i > 0 { v(2pt) }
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
  v(12pt)
}

// Education
#if education.len() > 0 {
  section-grid("Education", {
    for (i, e) in education.enumerate() {
      if i > 0 { v(2pt) }
      let parts = [#e.at("school") — #e.at("degree")]
      if e.at("year", default: none) != none {
        parts = [#parts · #str(e.at("year"))]
      }
      parts
      linebreak()
    }
  })
}
