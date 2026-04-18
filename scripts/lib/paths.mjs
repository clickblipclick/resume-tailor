import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, "..", "..");

export const paths = {
  root: repoRoot,
  content: path.join(repoRoot, "content"),
  templates: path.join(repoRoot, "templates"),
  jobs: path.join(repoRoot, "jobs"),
  inbox: path.join(repoRoot, "inbox"),
  master: path.join(repoRoot, "content", "master.yaml"),
  profile: path.join(repoRoot, "content", "profile.yaml"),
  templateHtml: path.join(repoRoot, "templates", "default", "resume.html.ejs"),
  templateCss: path.join(repoRoot, "templates", "default", "resume.css"),
};

export function templatePaths(name = "default") {
  const dir = path.join(repoRoot, "templates", name);
  return {
    dir,
    html: path.join(dir, "resume.html.ejs"),
    css: path.join(dir, "resume.css"),
  };
}
