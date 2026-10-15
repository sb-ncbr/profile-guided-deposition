import React, { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { useFormikContext } from "formik";
import { Icon } from "semantic-ui-react";
import { useDepositionCheck } from "./hooks";
import { countNotation, suggestType } from "./logic.mjs";
import "./profiles.css";

const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Files section with profile selection, requirement cards and file meanings around the standard uploader. */
export function ProfileFields({ record, uploader }) {
  const { setFieldValue } = useFormikContext();
  const { configuration, error, metadata, filesEnabled, present, keys, result } = useDepositionCheck(record);
  const selected = metadata.deposition_profile;
  const annotations = metadata.file_annotations ?? [];
  const profile = configuration?.profiles.find(
    (item) => item.id === selected?.id && item.revision === selected?.revision,
  );
  const setAnnotations = (value) => setFieldValue("metadata.file_annotations", value);

  // Drop annotations of files deleted in this session; annotations already stale on load stay flagged.
  const seen = useRef(new Set());
  useEffect(() => {
    const deleted = [...seen.current].filter((key) => !present.has(key));
    keys.forEach((key) => seen.current.add(key));
    deleted.forEach((key) => seen.current.delete(key));
    if (deleted.length && annotations.some((item) => deleted.includes(item.file_key))) {
      setAnnotations(annotations.filter((item) => !deleted.includes(item.file_key)));
    }
  }, [[...present].join("\0"), keys.join("\0"), annotations]);

  // Suggest a meaning for new uploads from their file names.
  useEffect(() => {
    if (!profile) return;
    const suggestions = keys
      .filter((key) => !annotations.some((item) => item.file_key === key))
      .map((key) => ({ file_key: key, type: suggestType(profile, key) }))
      .filter((item) => item.type)
      .map(({ file_key, type }) => ({ file_key, semantic_types: [type] }));
    if (suggestions.length) setAnnotations([...annotations, ...suggestions]);
  }, [profile, keys.join("\0"), annotations]);

  if (!filesEnabled || (configuration && !configuration.profiles.length)) return uploader;
  if (error) return <><p role="alert">{error}</p>{uploader}</>;
  if (!configuration) return <><p>Loading deposition profiles...</p>{uploader}</>;

  const types = new Map(configuration.semantic_types.map((type) => [type.id, type]));
  const permitted = new Set(profile?.semantic_types.map((type) => type.id) ?? []);
  const required = profile?.requirements.filter((requirement) => requirement.level === "required") ?? [];
  const within = (requirement, count) =>
    count >= requirement.min_files && (requirement.max_files == null || count <= requirement.max_files);
  const met = required.filter((requirement) => within(requirement, result.counts[requirement.id] ?? 0)).length;

  function changeAnnotation(key, changes) {
    const existing = annotations.find((item) => item.file_key === key);
    setAnnotations([...annotations.filter((item) => item.file_key !== key), { file_key: key, ...existing, ...changes }]);
  }

  return (
    <section className="profile-guided">
      <h2>Describe files with a profile</h2>
      <p>Choose a deposition profile, upload your files, and review their meanings. You can save your draft and continue later.</p>
      <label htmlFor="deposition-profile">Deposition profile</label>
      <select
        id="deposition-profile"
        value={profile?.id ?? ""}
        onChange={(event) => {
          const choice = configuration.profiles.find((item) => item.id === event.target.value);
          setFieldValue("metadata.deposition_profile", choice ? { id: choice.id, revision: choice.revision } : {});
        }}
      >
        <option value="">Select a profile</option>
        {configuration.profiles.map((item) => (
          <option key={item.id} value={item.id}>{item.dataset_category}</option>
        ))}
      </select>
      {selected?.id && !profile && (
        <p role="alert">This draft uses a profile version that is no longer available. Select a profile and review the file meanings.</p>
      )}

      {profile && (
        <>
          <h3>File requirements <small role="status">{met}/{required.length} required file counts met</small></h3>
          <p>File counts update automatically from the meanings you select.</p>
          <div className="profile-guided__requirements">
            {profile.requirements.map((requirement) => {
              const total = result.counts[requirement.id] ?? 0;
              const missing = (requirement.level === "required" && total < requirement.min_files)
                || (requirement.max_files != null && total > requirement.max_files);
              return (
                <div key={requirement.id} className={missing ? "is-missing" : ""}>
                  <strong>{requirement.label}</strong>
                  {requirement.help && <small>{requirement.help}</small>}
                  <strong>Files</strong>
                  {requirement.level === "recommended" && <small>Recommended</small>}
                  <div className="profile-guided__chips">
                    {requirement.semantic_types.map((id) => (
                      <span key={id} className="profile-guided__type" title={types.get(id)?.definition}>
                        {types.get(id)?.label ?? id}
                      </span>
                    ))}
                    <span title={countNotation(requirement)}>{countNotation(requirement, true)}</span>
                    {within(requirement, total) && (
                      <Icon name="check" className="profile-guided__count-satisfied" role="img"
                        aria-label="File-count requirement satisfied" aria-hidden={false} title="File-count requirement satisfied" />
                    )}
                  </div>
                  <span>{total} distinct file{total === 1 ? "" : "s"} matching</span>
                  {requirement.semantic_types.length > 1 && (
                    <small>Files with any of these meanings count toward this requirement.</small>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <h3>Upload files</h3>
      {uploader}

      {profile && (
        <>
          <h3>File assignments</h3>
          <p>Review the suggested meanings for each file and change them if needed.</p>
          {!keys.length ? <p>No completed uploads yet.</p> : (
            <div className="profile-guided__table-wrap">
              <table>
                <thead><tr><th>File and description</th><th>Semantic types</th></tr></thead>
                <tbody>
                  {keys.map((key) => {
                    const annotation = annotations.find((item) => item.file_key === key) ?? {};
                    const assigned = annotation.semantic_types ?? [];
                    const describe = assigned.some((id) => types.get(id)?.requires_description);
                    return (
                      <tr key={key}>
                        <td>
                          <strong>{key}</strong>
                          <label>
                            Description ({describe ? "required" : "optional"})
                            <input aria-label={`${key} description`} value={annotation.description ?? ""}
                              onChange={(event) => changeAnnotation(key, { description: event.target.value })} />
                          </label>
                          {result.errors.filter((item) => item.key === key).map((item) => (
                            <small key={item.message} role="alert">{sentence(item.message)}</small>
                          ))}
                        </td>
                        <td>
                          <div className="profile-guided__chips" role="group" aria-label={`${key} semantic types`}>
                            {configuration.semantic_types
                              .filter((type) => permitted.has(type.id) || assigned.includes(type.id))
                              .map((type) => (
                                <button key={type.id} type="button" title={type.definition} aria-pressed={assigned.includes(type.id)}
                                  onClick={() => changeAnnotation(key, {
                                    semantic_types: assigned.includes(type.id)
                                      ? assigned.filter((id) => id !== type.id)
                                      : [...assigned, type.id],
                                  })}>
                                  {type.label}{!permitted.has(type.id) && " (unsupported)"}
                                </button>
                              ))}
                            {assigned.filter((id) => !types.has(id)).map((id) => (
                              <button key={id} type="button"
                                onClick={() => changeAnnotation(key, { semantic_types: assigned.filter((other) => other !== id) })}>
                                Remove unknown type: {id}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {annotations.filter((item) => !keys.includes(item.file_key)).map((item) => (
            <p key={item.file_key} role="alert">
              {item.file_key} is no longer among the uploaded files.{" "}
              <button type="button" onClick={() => setAnnotations(annotations.filter((other) => other.file_key !== item.file_key))}>
                Remove stale annotation
              </button>
            </p>
          ))}
          <details>
            <summary>Semantic definitions</summary>
            {configuration.semantic_types.map((type) => (
              <p key={type.id}><strong>{type.label}: </strong>{type.definition}</p>
            ))}
          </details>
        </>
      )}
    </section>
  );
}

ProfileFields.propTypes = {
  record: PropTypes.object,
  uploader: PropTypes.node.isRequired,
};
