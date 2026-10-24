"""Design specification (single source of truth, report Sec. 5.5).

A rule-based parser stands in for the report's vision-language parser: it handles English and
common Urdu/Roman-Urdu garment terms. It is deliberately simple and its coverage is measured by
`tests/test_spec.py`, not assumed.
"""
from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field

VOCAB = {
    "garment": ["straight_kameez", "a_line_kameez", "short_kurta", "angrakha_kurta", "shalwar", "dupatta"],
    "neckline": ["round_gol_gala", "v_neck", "chinese_collar", "square", "boat"],
    "sleeves": ["sleeveless", "short", "three_quarter", "full", "bell"],
    "hem": ["straight", "curved", "flared", "high_low"],
    "border": ["none", "lace", "gota", "embroidery"],
    "placement": ["neckline", "sleeve_hem", "hem", "side_slit", "dupatta_border"],
    "embellishment": ["none", "lace", "button", "patch", "tassel"],
}

_SYNONYMS = {
    "garment": {"straight kameez": "straight_kameez", "straight shirt": "straight_kameez",
                "a-line": "a_line_kameez", "a line": "a_line_kameez", "flared kameez": "a_line_kameez",
                "short kurta": "short_kurta", "kurti": "short_kurta", "angrakha": "angrakha_kurta",
                "shalwar": "shalwar", "dupatta": "dupatta", "kameez": "straight_kameez", "kurta": "short_kurta"},
    "neckline": {"gol gala": "round_gol_gala", "round neck": "round_gol_gala", "round": "round_gol_gala",
                 "v-neck": "v_neck", "v neck": "v_neck", "chinese collar": "chinese_collar",
                 "mandarin": "chinese_collar", "square neck": "square", "boat neck": "boat"},
    "sleeves": {"sleeveless": "sleeveless", "short sleeve": "short", "half sleeve": "short",
                "three quarter": "three_quarter", "3/4": "three_quarter", "full sleeve": "full",
                "long sleeve": "full", "full sleeves": "full", "bell sleeve": "bell"},
    "hem": {"curved daman": "curved", "curved hem": "curved", "flared hem": "flared", "high low": "high_low",
            "high-low": "high_low", "straight hem": "straight"},
    "border": {"gota": "gota", "lace": "lace", "embroidered border": "embroidery"},
    "embellishment": {"lace": "lace", "button": "button", "buttons": "button", "patch": "patch",
                      "tassel": "tassel", "tassels": "tassel", "latkan": "tassel"},
    "placement": {"neckline": "neckline", "gala": "neckline", "sleeve hem": "sleeve_hem", "cuff": "sleeve_hem",
                  "hem": "hem", "daman": "hem", "chaak": "side_slit", "slit": "side_slit",
                  "dupatta border": "dupatta_border"},
}


@dataclass
class DesignSpec:
    garment: str = "straight_kameez"
    neckline: str = "round_gol_gala"
    sleeves: str = "short"
    hem: str = "straight"
    border: str = "none"
    embellishment: str = "none"
    placement: str | None = None
    style_tags: list[str] = field(default_factory=list)
    notes: str = ""

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def from_dict(cls, d: dict) -> "DesignSpec":
        known = {k: v for k, v in d.items() if k in cls.__dataclass_fields__}
        return cls(**known)


def validate(spec: DesignSpec | dict) -> list[str]:
    d = spec.to_dict() if isinstance(spec, DesignSpec) else spec
    errs = []
    for k, allowed in VOCAB.items():
        v = d.get(k)
        if v is None and k == "placement":
            continue
        if v not in allowed:
            errs.append(f"{k}={v!r} not in {allowed}")
    return errs


def parse_text(text: str) -> DesignSpec:
    """Keyword parser. Longest phrase wins; unknown fields keep defaults (reported in .notes)."""
    t = " " + re.sub(r"\s+", " ", text.lower()) + " "
    spec = DesignSpec()
    matched = []
    for fld, syn in _SYNONYMS.items():
        for phrase in sorted(syn, key=len, reverse=True):
            if re.search(r"(?<![a-z])" + re.escape(phrase) + r"(?![a-z])", t):
                setattr(spec, fld, syn[phrase])
                matched.append(fld)
                break
    if spec.embellishment != "none" and spec.placement is None:
        spec.placement = {"lace": "hem", "button": "neckline", "patch": "sleeve_hem", "tassel": "dupatta_border"}[spec.embellishment]
    for tag in ("formal", "casual", "bridal", "festive", "minimal", "heavy", "traditional", "modern"):
        if tag in t:
            spec.style_tags.append(tag)
    missing = [f for f in ("garment", "neckline", "sleeves") if f not in matched]
    spec.notes = ("defaults used for: " + ", ".join(missing)) if missing else ""
    return spec


def to_prompt(spec: DesignSpec) -> str:
    n = lambda s: s.replace("_", " ")
    p = f"a {n(spec.garment)} with a {n(spec.neckline)} neckline and {n(spec.sleeves)} sleeves, {n(spec.hem)} hem"
    if spec.embellishment != "none":
        p += f", {spec.embellishment} on the {n(spec.placement or 'hem')}"
    return p + ", flat lay product photo on a plain white background"
