from flask import Flask

from models.datasets.profiles.config import load_configuration
from models.datasets.profiles.views import create_api_blueprint


def test_serves_the_loaded_configuration():
    app = Flask(__name__)
    app.register_blueprint(create_api_blueprint(app))
    response = app.test_client().get("/deposition-profiles")
    assert response.status_code == 200
    assert response.get_json() == load_configuration()
