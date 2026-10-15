"""
Research dataset based on the Complete RDM metadata model.
"""
from __future__ import annotations

from invenio_i18n import lazy_gettext as _
from oarepo_model.api import model
from oarepo_model.customizations import AddMetadataExport, PrependMixin
from oarepo_model.datatypes.registry import from_yaml
from oarepo_rdm.model.presets import rdm_complete_preset

from .profiles.config import load_configuration
from .profiles.schema import ProfileSchemaMixin
from .serializers import DataCiteJSONSerializer

# Stop at startup when the deposition configuration is invalid.
load_configuration()

# TODO: Consider letting users add an image/icon for the model,
# so that the deposit model selection page is more visually appealing.
datasets_model = model(
    "datasets",
    version="1.0.0",
    description="Research dataset based on the Complete RDM metadata model.",
    presets=[

        rdm_complete_preset

    ],
    types=[
        from_yaml("metadata.yaml", __file__)
    ],
    metadata_type="Metadata",
    customizations=[
        PrependMixin("RecordSchema", ProfileSchemaMixin),
        # Add your customizations here, such as custom exports and class mixins. 
        # The list of available extensions is at https://github.com/oarepo/oarepo-model.
        # If you do not find a customization that suits your needs or need a
        # help with using customizations, please contact us at support@cesnet.cz and
        # specify the keyword "Invenio repository development" inside the subject or
        # mail body of the request.

        # export for datacite
        AddMetadataExport(
            code="datacite",
            name=_("Datacite export"),
            mimetype="application/vnd.datacite.datacite+json",
            serializer=DataCiteJSONSerializer()
        ),
    ],
    configuration={
        "ui_blueprint_name": "datasets_ui"
    }
)
