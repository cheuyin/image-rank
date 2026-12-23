"""Entrypoint: `uvicorn evalrig.main:app`."""

from evalrig.api.app import create_app
from evalrig.core.config import get_settings

app = create_app(get_settings())
