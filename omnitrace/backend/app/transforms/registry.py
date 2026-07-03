"""
Transform Registry — singleton that discovers and indexes all transforms.

Usage:
    from app.transforms.registry import registry
    
    all_transforms = registry.list_all()
    dns_transforms = registry.for_type(EntityType.domain)
    transform = registry.get("dns_resolve")
"""
from app.schemas.transforms import EntityType, TransformInfo
from app.transforms.base_transform import BaseTransform

# Import all concrete transforms
from app.transforms.dns_resolve import DNSResolveTransform
from app.transforms.whois_lookup import WHOISLookupTransform
from app.transforms.reverse_dns import ReverseDNSTransform
from app.transforms.ip_geolocation import IPGeolocationTransform
from app.transforms.email_to_breaches import EmailToBreachesTransform
from app.transforms.email_to_domain import EmailToDomainTransform
from app.transforms.cert_transparency import CertTransparencyTransform
from app.transforms.shodan_lookup import ShodanLookupTransform
from app.transforms.virustotal_lookup import VirusTotalLookupTransform


class TransformRegistry:
    """Holds all registered transforms and provides lookup by id / entity type."""

    def __init__(self):
        self._transforms: dict[str, BaseTransform] = {}
        self._register_builtins()

    def _register_builtins(self):
        """Register all built-in transforms."""
        builtins = [
            DNSResolveTransform(),
            WHOISLookupTransform(),
            ReverseDNSTransform(),
            IPGeolocationTransform(),
            EmailToBreachesTransform(),
            EmailToDomainTransform(),
            CertTransparencyTransform(),
            ShodanLookupTransform(),
            VirusTotalLookupTransform(),
        ]
        for t in builtins:
            self._transforms[t.id] = t

    def register(self, transform: BaseTransform):
        """Register a custom transform at runtime."""
        self._transforms[transform.id] = transform

    def get(self, transform_id: str) -> BaseTransform | None:
        """Get a transform by its id."""
        return self._transforms.get(transform_id)

    def list_all(self) -> list[TransformInfo]:
        """Return metadata for all registered transforms."""
        return [t.info for t in self._transforms.values()]

    def for_type(self, entity_type: EntityType) -> list[TransformInfo]:
        """Return transforms that accept a given entity type as input."""
        return [
            t.info
            for t in self._transforms.values()
            if entity_type in t.input_types
        ]


# Module-level singleton
registry = TransformRegistry()
