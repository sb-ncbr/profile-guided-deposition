"""Check a deposit's files against its deposition profile."""

from .config import load_configuration


def check_deposit(metadata, file_keys, configuration=None):
    """Return error messages; an empty list means the files meet the selected profile.

    ``file_keys`` is the repository's current file inventory. Requirement matches
    are derived from the annotated semantic types; each distinct file counts once
    per matching requirement.
    """
    configuration = configuration or load_configuration()
    if not configuration["profiles"]:
        return []

    selected = metadata.get("deposition_profile") or {}
    profile = next((item for item in configuration["profiles"] if item["id"] == selected.get("id")), None)
    if profile is None:
        return ["Select a deposition profile."]

    errors = []
    name = profile["dataset_category"]
    if selected.get("revision") != profile["revision"]:
        errors.append(f"{name}: the profile has changed since it was selected. "
                      "Select it again and review the file meanings.")

    types = {item["id"]: item for item in configuration["semantic_types"]}
    permitted = {item["id"]: item for item in profile["semantic_types"]}
    inventory = set(file_keys)

    annotations = {}
    for annotation in metadata.get("file_annotations") or []:
        key = annotation.get("file_key")
        if key not in inventory:
            errors.append(f"{key}: this file is no longer in the deposit. Remove its annotation.")
        elif key in annotations:
            errors.append(f"{key}: the file is annotated more than once. Keep one annotation.")
        else:
            annotations[key] = annotation

    for key in sorted(inventory):
        annotation = annotations.get(key) or {}
        assigned = annotation.get("semantic_types") or []
        if not assigned:
            errors.append(f"{key}: select at least one file meaning.")
            continue
        if len(set(assigned)) < len(assigned):
            errors.append(f"{key}: remove the repeated file meaning.")
        for type_id in dict.fromkeys(assigned):
            label = types.get(type_id, {}).get("label", type_id)
            if type_id not in permitted:
                errors.append(f"{key}: {label} is not a file meaning in the {name} profile.")
                continue
            formats = permitted[type_id].get("formats")
            if formats and not any(key.lower().endswith("." + suffix.lower()) for suffix in formats):
                errors.append(f"{key}: {label} accepts {', '.join(formats)} files.")
            if types[type_id].get("requires_description") and not (annotation.get("description") or "").strip():
                errors.append(f"{key}: {label} needs a description of what the file is.")

    for requirement in profile["requirements"]:
        matching = set(requirement["semantic_types"])
        count = sum(1 for annotation in annotations.values()
                    if matching & set(annotation.get("semantic_types") or []))
        label = requirement["label"]
        minimum, maximum = requirement["min_files"], requirement.get("max_files")
        if requirement["level"] == "required" and count < minimum:
            errors.append(" ".join(filter(None, [
                f"{label}: {count} of at least {_files(minimum)}.", requirement.get("help")])))
        if maximum is not None and count > maximum:
            errors.append(f"{label}: {count} of at most {_files(maximum)}. Remove or reassign the extra files.")
    return errors


def _files(count):
    return f"{count} file" if count == 1 else f"{count} files"
