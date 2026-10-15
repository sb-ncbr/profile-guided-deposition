"""Run the profile check whenever the record schema validates a draft.

The record schema runs on draft saves (errors are reported and the draft is
kept), in ``validate_draft()`` (used by community submission and publish
requests) and on publication, where any error blocks it.
"""

from marshmallow import ValidationError, validates_schema
from marshmallow_utils.context import context_schema

from .rules import check_deposit


class ProfileSchemaMixin:
    @validates_schema(skip_on_field_errors=False)
    def validate_deposition_profile(self, data, **kwargs):
        draft = context_schema.get().get("record")
        if draft is None:
            return
        if not (data.get("files") or {}).get("enabled", draft.files.enabled):
            return
        errors = check_deposit(data.get("metadata") or {}, draft.files.entries.keys())
        if errors:
            raise ValidationError({"metadata": {"file_annotations": errors}})
