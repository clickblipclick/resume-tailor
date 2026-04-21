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
  templateTyp: path.join(repoRoot, "templates", "default", "resume.typ"),
  templateFonts: path.join(repoRoot, "templates", "default", "fonts"),
};
