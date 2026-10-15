// Form-side profile logic. checkDeposit mirrors models/datasets/profiles/rules.py:
// keep its rules, messages and their order in step with the server check.

function patternExpression(pattern) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*");
  return new RegExp(`^${escaped}$`, "i");
}

/** The permitted type whose filename pattern matches most specifically, if exactly one does. */
export function suggestType(profile, key) {
  const matches = profile.semantic_types.flatMap((type) =>
    (type.filename_patterns ?? [])
      .filter((pattern) => patternExpression(pattern).test(key))
      .map((pattern) => ({ type, score: pattern.replaceAll("*", "").length })),
  );
  if (!matches.length) return undefined;
  const best = Math.max(...matches.map((match) => match.score));
  const types = new Set(matches.filter((match) => match.score === best).map((match) => match.type.id));
  // Equally specific patterns of different types leave the choice to the depositor.
  return types.size === 1 ? [...types][0] : undefined;
}

/** File-count notation for a requirement, e.g. "1+ files" or compact "1–3". */
export function countNotation({ min_files: minimum, max_files: maximum }, compact = false) {
  if (maximum == null) return compact ? `${minimum}+` : `${minimum}+ files`;
  if (minimum === maximum) return compact ? `${minimum}` : files(minimum);
  return compact ? `${minimum}–${maximum}` : `${minimum}–${maximum} files`;
}

function files(count) {
  return count === 1 ? `${count} file` : `${count} files`;
}

/**
 * Check annotations against the selected profile.
 * Returns { errors: [{ key, message }], counts: { [requirementId]: number } };
 * key is null for messages about the profile or a requirement.
 */
export function checkDeposit(configuration, metadata, fileKeys) {
  const errors = [];
  const counts = {};
  const add = (key, message) => errors.push({ key, message });
  if (!configuration.profiles.length) return { errors, counts };

  const selected = metadata?.deposition_profile ?? {};
  const profile = configuration.profiles.find((item) => item.id === selected.id);
  if (!profile) {
    add(null, "Select a deposition profile.");
    return { errors, counts };
  }
  const name = profile.dataset_category;
  if (selected.revision !== profile.revision) {
    add(null, `${name}: the profile has changed since it was selected. Select it again and review the file meanings.`);
  }

  const types = new Map(configuration.semantic_types.map((item) => [item.id, item]));
  const permitted = new Map(profile.semantic_types.map((item) => [item.id, item]));
  const inventory = new Set(fileKeys);

  const annotations = new Map();
  for (const annotation of metadata?.file_annotations ?? []) {
    const key = annotation.file_key;
    if (!inventory.has(key)) add(key, "this file is no longer in the deposit. Remove its annotation.");
    else if (annotations.has(key)) add(key, "the file is annotated more than once. Keep one annotation.");
    else annotations.set(key, annotation);
  }

  for (const key of [...inventory].sort()) {
    const annotation = annotations.get(key) ?? {};
    const assigned = annotation.semantic_types ?? [];
    if (!assigned.length) {
      add(key, "select at least one file meaning.");
      continue;
    }
    if (new Set(assigned).size < assigned.length) add(key, "remove the repeated file meaning.");
    for (const typeId of new Set(assigned)) {
      const label = types.get(typeId)?.label ?? typeId;
      if (!permitted.has(typeId)) {
        add(key, `${label} is not a file meaning in the ${name} profile.`);
        continue;
      }
      const formats = permitted.get(typeId).formats;
      if (formats?.length && !formats.some((suffix) => key.toLowerCase().endsWith(`.${suffix.toLowerCase()}`))) {
        add(key, `${label} accepts ${formats.join(", ")} files.`);
      }
      if (types.get(typeId)?.requires_description && !(annotation.description ?? "").trim()) {
        add(key, `${label} needs a description of what the file is.`);
      }
    }
  }

  for (const requirement of profile.requirements) {
    const matching = new Set(requirement.semantic_types);
    const count = [...annotations.values()].filter((annotation) =>
      (annotation.semantic_types ?? []).some((id) => matching.has(id)),
    ).length;
    counts[requirement.id] = count;
    const { label, min_files: minimum, max_files: maximum } = requirement;
    if (requirement.level === "required" && count < minimum) {
      add(null, [`${label}: ${count} of at least ${files(minimum)}.`, requirement.help].filter(Boolean).join(" "));
    }
    if (maximum != null && count > maximum) {
      add(null, `${label}: ${count} of at most ${files(maximum)}. Remove or reassign the extra files.`);
    }
  }
  return { errors, counts };
}

export function errorText({ key, message }) {
  return key == null ? message : `${key}: ${message}`;
}
