"""Request/response DTOs for the HTTP API."""

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    service: str


class ImageModelResponse(BaseModel):
    id: str
    name: str
    supports_seed: bool
    input_modalities: list[str]


class PromptResponse(BaseModel):
    id: str
    label: str
    category: str
    prompt: str
    held_out: bool
    version: int
