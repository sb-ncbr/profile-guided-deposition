import React from "react";
import PropTypes from "prop-types";
import { PublishButton } from "@js/oarepo_ui/forms";
import { useDepositionCheck } from "./hooks";

/** The standard publish button, disabled while the files do not meet the selected profile. */
export function ProfilePublishButton({ record }) {
  const { configuration, filesEnabled, result } = useDepositionCheck(record);
  const blocked = Boolean(configuration) && filesEnabled && result.errors.length > 0;
  // Pass `disabled` only when blocked, so the standard button keeps its own conditions otherwise.
  return (
    <div className="publish-button-container">
      <PublishButton record={record} {...(blocked && { disabled: true })} />
      {blocked && (
        <p className="profile-guided__publish-note">Complete the file requirements in Files and meanings before publishing.</p>
      )}
    </div>
  );
}

ProfilePublishButton.propTypes = {
  record: PropTypes.object,
};
