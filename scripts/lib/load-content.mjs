import fs from "node:fs/promises";
import yaml from "js-yaml";

async function readYaml(p) {
  const raw = await fs.readFile(p, "utf8");
  return yaml.load(raw);
}

export async function resolveResume({
  profilePath,
  masterPath,
  selectionsPath,
  selectionsOverride,
}) {
  const profile = await readYaml(profilePath);
  const master = await readYaml(masterPath);
  const selections =
    selectionsOverride ??
    (selectionsPath ? await readYaml(selectionsPath) : null);

  if (!selections) {
    return {
      profile,
      roles: master.roles,
      skills: master.skills ?? [],
      education: master.education ?? [],
      recognition: master.recognition ?? [],
      template: undefined,
    };
  }

  const roleById = Object.fromEntries((master.roles ?? []).map((r) => [r.id, r]));
  const roles = [];
  for (const roleId of selections.role_order ?? []) {
    const role = roleById[roleId];
    if (!role) throw new Error(`selections.role_order references unknown role: ${roleId}`);
    const bulletSelections = selections.bullets?.[roleId] ?? [];
    const bulletById = Object.fromEntries((role.bullets ?? []).map((b) => [b.id, b]));
    const bullets = bulletSelections.map((sel) => {
      const base = bulletById[sel.id];
      if (!base) throw new Error(`selections references unknown bullet: ${sel.id}`);
      return sel.override ? { ...base, text: sel.override } : base;
    });
    roles.push({ ...role, bullets });
  }

  const skills = selections.skills_include
    ? (master.skills ?? []).filter((s) => selections.skills_include.includes(s.name))
    : master.skills ?? [];

  const recognition = selections.recognition_include
    ? (master.recognition ?? []).filter((r) => selections.recognition_include.includes(r.id))
    : master.recognition ?? [];

  return { profile, roles, skills, education: master.education ?? [], recognition, template: selections.template };
}
