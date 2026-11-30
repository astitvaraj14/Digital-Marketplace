"""AI product description, key specs, and SEO copywriter service for sellers."""

import json
import re
from typing import Any, Dict, List, Optional

from google.genai import types
from pydantic import BaseModel, Field, model_validator

from .genai_cache import (
    GenAICacheService,
    create_gemini_client,
    get_gemini_model,
    is_rate_limit_error,
)

RATE_LIMIT_FALLBACK = "Service rate-limited. Generic description template applied."


class DescriptionRequest(BaseModel):
    """Input payload supporting both structured seller fields and raw keywords."""

    title: Optional[str] = None
    category: str = "General"
    features: List[str] = Field(default_factory=list)
    target_audience: str = "General Buyers"
    keywords: Optional[str] = None

    @model_validator(mode="after")
    def populate_from_keywords(self) -> "DescriptionRequest":
        has_title = bool(self.title and self.title.strip())
        has_keywords = bool(self.keywords and self.keywords.strip())
        if not has_title and not has_keywords:
            raise ValueError("Either 'title' or 'keywords' must be provided.")

        if not has_title and has_keywords:
            parts = [p.strip() for p in re.split(r"[,;\n]+", self.keywords) if p.strip()]
            self.title = parts[0].title() if parts else self.keywords.strip().title()
            if not self.features:
                self.features = parts or [self.keywords.strip()]
        elif has_title:
            self.title = self.title.strip()
            if not self.features and has_keywords:
                self.features = [
                    p.strip()
                    for p in re.split(r"[,;\n]+", self.keywords)
                    if p.strip()
                ]
        return self


class GeneratedCopyOutput(BaseModel):
    """JSON structural validation schema for generated seller copy."""

    title: str = Field(..., min_length=1)
    overview: str = Field(..., min_length=1)
    highlights: List[str] = Field(default_factory=list)
    key_specs: List[str] = Field(default_factory=list)
    seo_tags: List[str] = Field(default_factory=list)


def _format_markdown(structured: GeneratedCopyOutput) -> str:
    """Render validated structured copy into clean Markdown sections."""
    highlights_md = "\n".join(f"- {item}" for item in structured.highlights) or "- High-quality construction"
    specs_md = "\n".join(f"- {spec}" for spec in structured.key_specs) or "- Standard retail specifications"
    tags_md = ", ".join(structured.seo_tags) if structured.seo_tags else structured.title.lower()
    return (
        f"### 1. Catchy Product Overview\n{structured.overview}\n\n"
        f"### 2. Key Highlights\n{highlights_md}\n\n"
        f"### 3. Key Specifications\n{specs_md}\n\n"
        f"### 4. Recommended Search Keywords / Meta Tags\n{tags_md}"
    )


class CopywriterService:
    """Generates SEO-optimized, schema-validated product descriptions with caching."""

    def __init__(self, cache: GenAICacheService):
        self.cache = cache
        self.client = create_gemini_client()
        self.model = get_gemini_model()

    def _build_prompt(self, req: DescriptionRequest) -> str:
        features_text = ", ".join(req.features) if req.features else (req.keywords or req.title)
        return (
            "Create a compelling, SEO-optimized product listing for an e-commerce platform.\n\n"
            f"Product Name: {req.title}\n"
            f"Category: {req.category}\n"
            f"Key Features: {features_text}\n"
            f"Target Audience: {req.target_audience}\n\n"
            "Return valid JSON with keys: "
            "'title' (concise marketable title), "
            "'overview' (2-3 sentence catchy product overview), "
            "'highlights' (array of 3-5 highlight bullet strings), "
            "'key_specs' (array of 'Spec: Value' strings), and "
            "'seo_tags' (array of 5-8 search-optimized SEO tags)."
        )

    def _parse_and_validate(self, raw_text: str, req: DescriptionRequest) -> Dict[str, Any]:
        """Validate LLM JSON output against Pydantic schema, falling back to Markdown wrap."""
        cleaned = (raw_text or "").strip()
        # Strip optional markdown code fences if returned by model
        fenced = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.DOTALL).strip()
        try:
            structured = GeneratedCopyOutput.model_validate_json(fenced)
            markdown = _format_markdown(structured)
            return {
                "title": structured.title,
                "description": markdown,
                "tags": ", ".join(structured.seo_tags),
                "highlights": structured.highlights,
                "key_specs": structured.key_specs,
                "seo_tags": structured.seo_tags,
            }
        except Exception:
            fallback_tags = [t.strip().lower() for t in (req.features or [req.category]) if t.strip()]
            return {
                "title": req.title or "Product Listing",
                "description": cleaned or RATE_LIMIT_FALLBACK,
                "tags": ", ".join(fallback_tags),
                "highlights": req.features,
                "key_specs": [],
                "seo_tags": fallback_tags,
            }

    async def generate_product_copy_structured(self, req: DescriptionRequest) -> Dict[str, Any]:
        """Generate structured and Markdown copy with MongoDB cache & JSON validation."""
        cache_key = self.cache.generate_hash("copywriter_structured", req.model_dump())
        cached = await self.cache.get_cached_response(cache_key)
        if cached:
            try:
                return json.loads(cached)
            except json.JSONDecodeError:
                return {
                    "title": req.title or "Product Listing",
                    "description": cached,
                    "tags": ", ".join(req.features),
                    "highlights": req.features,
                    "key_specs": [],
                    "seo_tags": req.features,
                }

        if self.client is None:
            raise ValueError("GEMINI_API_KEY is not set in environment variables.")

        prompt = self._build_prompt(req)
        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.7,
                    response_mime_type="application/json",
                    response_schema=GeneratedCopyOutput,
                ),
            )
            payload = self._parse_and_validate(response.text or "", req)
            await self.cache.set_cached_response(cache_key, json.dumps(payload))
            return payload
        except Exception as exc:
            if is_rate_limit_error(exc):
                return {
                    "title": req.title or "Product Listing",
                    "description": RATE_LIMIT_FALLBACK,
                    "tags": ", ".join(req.features),
                    "highlights": req.features,
                    "key_specs": [],
                    "seo_tags": req.features,
                }
            raise

    async def generate_product_copy(self, req: DescriptionRequest) -> str:
        """Generate formatted Markdown product description (PDF-compatible signature)."""
        result = await self.generate_product_copy_structured(req)
        return result["description"]

