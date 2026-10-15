import { DepositFormApp, parseFormAppConfig, EDTFSingleDatePicker } from "@js/oarepo_ui/forms";
import { RDMCompleteSections } from "@js/oarepo_rdm/form";
import React from "react";
import ReactDOM from "react-dom";
import { parametrize } from "react-overridable";
import { ProfileFields } from "./profiles/ProfileFields";
import { ProfilePublishButton } from "./profiles/PublishButton";

const parametrizeEDTFSingleDatePicker = parametrize(EDTFSingleDatePicker, {
  customInputProps: { width: 16 },
});

const { rootEl, config, ...rest } = parseFormAppConfig();

const componentOverrides = {
  "InvenioRdmRecords.DepositForm.DatesField.DateField":
    parametrizeEDTFSingleDatePicker,
  [`${config.overridableIdPrefix}.TabForm.PublishButton`]: ProfilePublishButton,
};

// Wrap the standard Files section with profile selection and file meanings.
const sections = RDMCompleteSections.map((section) =>
  section.key === "files"
    ? {
        ...section,
        label: "Files and meanings",
        component: (props) => <ProfileFields {...props} uploader={<section.component {...props} />} />,
        includesPaths: [...section.includesPaths, "metadata.deposition_profile", "metadata.file_annotations"],
      }
    : section,
);

ReactDOM.render(
  <DepositFormApp
    config={config}
    {...rest}
    sections={sections}
    componentOverrides={componentOverrides}
    useWizardForm
  />,
  rootEl,
);
