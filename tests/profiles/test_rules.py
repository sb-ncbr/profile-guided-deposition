from pathlib import Path

from models.datasets.profiles.config import load_configuration
from models.datasets.profiles.rules import check_deposit

CONFIGURATION = load_configuration(Path(__file__).parent / "config")
SURVEY = {"id": "field-survey", "revision": "1"}
CONFORMING = [
    {"file_key": "site.jpg", "semantic_types": ["site-photo"]},
    {"file_key": "day-notes.txt", "semantic_types": ["field-notebook"]},
    {"file_key": "README.md", "semantic_types": ["other"], "description": "How the survey was organised."},
]


def check(annotations, file_keys=None, profile=SURVEY, configuration=CONFIGURATION):
    if file_keys is None:
        file_keys = [item["file_key"] for item in annotations]
    return check_deposit({"deposition_profile": profile, "file_annotations": annotations}, file_keys, configuration)


def test_conforming_deposit_has_no_errors():
    assert check(CONFORMING) == []
    assert check([], [], profile=None, configuration={"semantic_types": [], "profiles": []}) == []


def test_profile_selection():
    assert check(CONFORMING, profile=None) == ["Select a deposition profile."]
    assert check(CONFORMING, profile={"id": "field-survey", "revision": "0"}) == [
        "Field survey: the profile has changed since it was selected. Select it again and review the file meanings."]


def test_annotations_follow_the_inventory_and_the_profile():
    annotations = CONFORMING + [
        {"file_key": "deleted.jpg", "semantic_types": ["site-photo"]},
        {"file_key": "site.jpg", "semantic_types": ["site-photo"]},
        {"file_key": "drone.png", "semantic_types": ["site-photo", "site-photo", "drone-video"]},
    ]
    assert check(annotations, ["site.jpg", "day-notes.txt", "README.md", "drone.png", "unlabelled.csv"]) == [
        "deleted.jpg: this file is no longer in the deposit. Remove its annotation.",
        "site.jpg: the file is annotated more than once. Keep one annotation.",
        "drone.png: remove the repeated file meaning.",
        "drone.png: drone-video is not a file meaning in the Field survey profile.",
        "unlabelled.csv: select at least one file meaning.",
    ]


def test_formats_and_descriptions():
    annotations = [
        {"file_key": "site.JPG", "semantic_types": ["site-photo"]},
        {"file_key": "site.pdf", "semantic_types": ["site-photo"]},
        {"file_key": "README.md", "semantic_types": ["other"], "description": "  "},
        {"file_key": "day-notes.txt", "semantic_types": ["field-notebook"]},
    ]
    assert check(annotations) == [
        "README.md: Other needs a description of what the file is.",
        "site.pdf: Site photo accepts jpg, png, tiff files.",
    ]


def test_counts_each_file_once_per_requirement():
    configuration = {
        "semantic_types": CONFIGURATION["semantic_types"],
        "profiles": [{
            "id": "survey", "revision": "1", "dataset_category": "Survey",
            "semantic_types": [{"id": "site-photo"}, {"id": "field-notebook"}],
            "requirements": [
                {"id": "material", "label": "Field material", "level": "required", "min_files": 2,
                 "semantic_types": ["site-photo", "field-notebook"], "help": "Add photos or notes."},
                {"id": "notes", "label": "Notes", "level": "recommended", "min_files": 1, "max_files": 1,
                 "semantic_types": ["field-notebook"]},
            ],
        }],
    }
    both = {"file_key": "annotated-photo.png", "semantic_types": ["site-photo", "field-notebook"]}
    profile = {"id": "survey", "revision": "1"}
    assert check([both], profile=profile, configuration=configuration) == [
        "Field material: 1 of at least 2 files. Add photos or notes."]
    notes = [both, {"file_key": "notes.txt", "semantic_types": ["field-notebook"]}]
    assert check(notes, profile=profile, configuration=configuration) == [
        "Notes: 2 of at most 1 file. Remove or reassign the extra files."]
    assert check([], [], profile=profile, configuration=configuration) == [
        "Field material: 0 of at least 2 files. Add photos or notes."]
