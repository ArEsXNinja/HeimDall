"""
HeimDall Transforms Package

Maltego-style transforms: each takes a single Entity and returns
new Entities + Edges via a modular, pluggable architecture.
"""
from app.transforms.registry import registry

__all__ = ["registry"]
