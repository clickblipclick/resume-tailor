#!/usr/bin/env bun
import fs from "node:fs/promises";
import path from "node:path";
import chokidar from "chokidar";
import { renderResumeHtml } from "./render.mjs";
import yaml from "js-yaml";
import { paths, templatePaths } from "./lib/paths.mjs";

const PORT = Number(process.env.PORT ?? 4173);

const jobSlug = process.argv[2];
const defaultSelectionsPath = jobSlug
  ? path.join(paths.jobs, jobSlug, "selections.yaml")
  : undefined;

const clients = new Set();

function broadcastReload() {
  for (const c of clients) c.write(`event: reload\ndata: 1\n\n`);
}

async function currentTemplateCss() {
  if (defaultSelectionsPath) {
    try {
      const sel = yaml.load(await fs.readFile(defaultSelectionsPath, "utf8"));
      if (sel?.template) return templatePaths(sel.template).css;
    } catch {}
  }
  return templatePaths("default").css;
}

async function handle(req) {
  const url = new URL(req.url);
  if (url.pathname === "/events") {
    let controller;
    const stream = new ReadableStream({ start(c) { controller = c; } });
    const encoder = new TextEncoder();
    const writer = {
      write(s) { controller.enqueue(encoder.encode(s)); },
      close() { controller.close(); },
    };
    clients.add(writer);
    req.signal.addEventListener("abort", () => { clients.delete(writer); writer.close(); });
    writer.write(`: connected\n\n`);
    return new Response(stream, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    });
  }
  if (url.pathname === "/resume.css") {
    const cssPath = await currentTemplateCss();
    const css = await fs.readFile(cssPath, "utf8");
    return new Response(css, { headers: { "Content-Type": "text/css" } });
  }
  // default: render current resume
  const selectionsParam = url.searchParams.get("selections");
  const selectionsPath = selectionsParam ? path.resolve(selectionsParam) : defaultSelectionsPath;
  const html = await renderResumeHtml({
    selectionsPath,
    cssHref: "/resume.css",
  });
  const injected = html.replace(
    "</body>",
    `<script>new EventSource("/events").addEventListener("reload", () => location.reload());</script></body>`,
  );
  return new Response(injected, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

const server = Bun.serve({ port: PORT, fetch: handle });
console.log(`Preview at http://localhost:${server.port}`);

chokidar
  .watch([paths.content, paths.templates, paths.jobs], {
    ignoreInitial: true,
    ignored: /(^|[\\/])\..|\.pdf$/,
  })
  .on("all", (event, p) => {
    console.log(`[${event}] ${path.relative(paths.root, p)}`);
    broadcastReload();
  });
