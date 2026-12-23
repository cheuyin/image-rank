"""API tests use a fake provider: no network, no API spend."""

from fastapi.testclient import TestClient

from evalrig.api.app import create_app
from evalrig.providers.base import ImageModelInfo


class FakeProvider:
    @property
    def name(self) -> str:
        return "fake"

    async def list_image_models(self) -> list[ImageModelInfo]:
        return [
            ImageModelInfo(
                id="fake/model-a", name="Model A", supports_seed=True, input_modalities=("text",)
            ),
            ImageModelInfo(id="fake/model-b", name="Model B"),
        ]

    async def list_model_endpoints(self, model_id):  # pragma: no cover - not exercised here
        return []

    async def generate(self, request):  # pragma: no cover - not exercised here
        raise NotImplementedError


def test_health() -> None:
    client = TestClient(create_app(image_provider=FakeProvider()))
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "lensbench"}


def test_list_models() -> None:
    client = TestClient(create_app(image_provider=FakeProvider()))
    response = client.get("/api/models")
    assert response.status_code == 200
    models = response.json()
    assert models[0] == {
        "id": "fake/model-a",
        "name": "Model A",
        "supports_seed": True,
        "input_modalities": ["text"],
    }
    assert models[1]["supports_seed"] is False
