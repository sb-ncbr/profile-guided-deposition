// Same cases and messages as test_rules.py, so the form and the server stay in step.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDeposit, countNotation, errorText, suggestType } from "../../ui/datasets/semantic-ui/js/datasets/forms/profiles/logic.mjs";

const configuration = {
  semantic_types: [
    { id: "site-photo", label: "Site photo", definition: "A photograph taken at the study site." },
    { id: "field-notebook", label: "Field notebook", definition: "Notes written during fieldwork." },
    { id: "other", label: "Other", definition: "A file that none of the profile's types describe.", requires_description: true },
  ],
  profiles: [{
    id: "field-survey", revision: "1", dataset_category: "Field survey",
    semantic_types: [
      { id: "site-photo", filename_patterns: ["*.jpg", "*.png"], formats: ["jpg", "png", "tiff"] },
      { id: "field-notebook", filename_patterns: ["*notes*"] },
      { id: "other", filename_patterns: ["*"] },
    ],
    requirements: [
      { id: "photos", label: "Site photos", level: "required", min_files: 1, max_files: 50,
        semantic_types: ["site-photo"], help: "Upload at least one photo of the site." },
      { id: "notes", label: "Field notes", level: "recommended", min_files: 1, semantic_types: ["field-notebook"] },
    ],
  }],
};
const survey = { id: "field-survey", revision: "1" };

function check(annotations, fileKeys = annotations.map((item) => item.file_key)) {
  return checkDeposit(configuration, { deposition_profile: survey, file_annotations: annotations }, fileKeys);
}

test("suggests the most specific matching type", () => {
  const [profile] = configuration.profiles;
  assert.equal(suggestType(profile, "site.JPG"), "site-photo");
  assert.equal(suggestType(profile, "day-notes.txt"), "field-notebook");
  assert.equal(suggestType(profile, "README.md"), "other");
  assert.equal(countNotation({ min_files: 1, max_files: 3 }), "1–3 files");
  assert.equal(countNotation({ min_files: 1 }, true), "1+");
});

test("reports formats and descriptions like the server", () => {
  const result = check([
    { file_key: "site.JPG", semantic_types: ["site-photo"] },
    { file_key: "site.pdf", semantic_types: ["site-photo"] },
    { file_key: "README.md", semantic_types: ["other"], description: "  " },
    { file_key: "day-notes.txt", semantic_types: ["field-notebook"] },
  ]);
  assert.deepEqual(result.errors.map(errorText), [
    "README.md: Other needs a description of what the file is.",
    "site.pdf: Site photo accepts jpg, png, tiff files.",
  ]);
});

test("counts each file once per requirement and reports missing required files", () => {
  assert.deepEqual(check([]).errors.map(errorText), [
    "Site photos: 0 of at least 1 file. Upload at least one photo of the site.",
  ]);
  const result = check([{ file_key: "annotated.png", semantic_types: ["site-photo", "field-notebook"] }]);
  assert.deepEqual(result.counts, { photos: 1, notes: 1 });
  assert.deepEqual(result.errors, []);
});
