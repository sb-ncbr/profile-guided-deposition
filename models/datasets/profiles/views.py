"""Publish the deposition configuration for the deposit form and other software."""

from flask import Blueprint, jsonify

from .config import load_configuration


def create_api_blueprint(app):
    """Serve the semantic types and profiles at ``/api/deposition-profiles``."""
    blueprint = Blueprint("deposition_profiles", __name__)

    @blueprint.get("/deposition-profiles")
    def deposition_profiles():
        return jsonify(load_configuration())

    return blueprint
