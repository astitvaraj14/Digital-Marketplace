"""Automatic product image detection from public web image APIs."""

import logging
import re
from typing import Dict, List, Optional
from urllib.parse import urlparse
import httpx

logger = logging.getLogger("smartcart.image_search")

_IMAGE_CACHE: Dict[str, Dict] = {}
_MAX_CACHE_ENTRIES = 500
_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9",
}
_WIKI_HEADERS = {
    "User-Agent": "SmartCartAI/1.0 (https://github.com/astitvaraj14/Digital-Marketplace)",
}
_PREFERRED_IMAGE_HOSTS = (
    "media-amazon.com",
    "ssl-images-amazon.com",
    "shopify.com",
    "ebayimg.com",
    "nordstrommedia.com",
    "target.scene7.com",
    "wikimedia.org",
    "openlibrary.org",
    "nike.com",
    "adidas.com",
    "apple.com",
    "sony.com",
)


def _pick_local_fallback(query: str, category: Optional[str] = None) -> str:
    lower = f"{query} {category or ''}".lower()
    if "keyboard" in lower or "mouse" in lower:
        return "/products/keyboard.jpg"
    if "carafe" in lower or "coffee" in lower or "kitchen" in lower or "kettle" in lower:
        return "/products/carafe.jpg"
    if "backpack" in lower or "bag" in lower or "accessories" in lower or "wallet" in lower:
        return "/products/backpack.jpg"
    if "headphone" in lower or "earbud" in lower or "airpod" in lower or "speaker" in lower:
        return "/products/headphones.jpg"
    if "book" in lower:
        return "/products/books.jpg"
    if "shirt" in lower or "hoodie" in lower or "jacket" in lower or "apparel" in lower or "jeans" in lower or "shoe" in lower or "boot" in lower:
        return "/products/apparel.jpg"
    return "/products/smartwatch.jpg"


def _is_preferred_host(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return any(preferred in host for preferred in _PREFERRED_IMAGE_HOSTS)


async def _filter_reachable(client: httpx.AsyncClient, urls: List[str], limit: int = 5) -> List[str]:
    """Keep image URLs that respond cleanly to GET with TLS and an image content-type."""
    ordered = sorted(urls, key=lambda u: (0 if _is_preferred_host(u) else 1))
    verified: List[str] = []
    for url in ordered:
        if len(verified) >= limit:
            break
        try:
            async with client.stream("GET", url, timeout=3.5) as resp:
                if resp.status_code == 200:
                    ctype = (resp.headers.get("content-type") or "").lower()
                    if "image" in ctype or "octet-stream" in ctype:
                        verified.append(url)
        except Exception:
            continue
    return verified


async def _search_bing(client: httpx.AsyncClient, query: str) -> List[str]:
    resp = await client.get(
        "https://www.bing.com/images/async",
        params={"q": f"{query} product", "async": "content", "first": 1, "count": 15},
    )
    if resp.status_code != 200:
        return []

    raw_urls = re.findall(r"murl&quot;:&quot;(https?://[^&]+?)&quot;", resp.text)
    candidates: List[str] = []
    for url in raw_urls:
        lower = url.lower()
        if ".svg" in lower:
            continue
        if url not in candidates:
            candidates.append(url)
    return await _filter_reachable(client, candidates[:15], limit=5)


async def _search_openlibrary(client: httpx.AsyncClient, query: str) -> List[str]:
    clean_q = re.sub(r"\bbook\b", "", query, flags=re.IGNORECASE).strip() or query
    resp = await client.get(
        "https://openlibrary.org/search.json",
        params={"q": clean_q, "limit": 5},
    )
    if resp.status_code != 200:
        return []

    docs = resp.json().get("docs") or []
    candidates: List[str] = []
    for doc in docs:
        cover_id = doc.get("cover_i")
        if cover_id:
            url = f"https://covers.openlibrary.org/b/id/{cover_id}-L.jpg"
            if url not in candidates:
                candidates.append(url)
    return candidates[:5]


async def _search_openverse(client: httpx.AsyncClient, query: str) -> List[str]:
    resp = await client.get(
        "https://api.openverse.org/v1/images/",
        params={"q": query, "page_size": 6, "mature": "false"},
        headers=_WIKI_HEADERS,
    )
    if resp.status_code != 200:
        return []

    results = resp.json().get("results") or []
    candidates: List[str] = []
    for item in results:
        if (item.get("filetype") or "").lower() == "svg":
            continue
        url = item.get("thumbnail") or item.get("url")
        if url and url not in candidates:
            candidates.append(url)
    return candidates


async def _search_wikimedia(client: httpx.AsyncClient, query: str) -> List[str]:
    resp = await client.get(
        "https://commons.wikimedia.org/w/api.php",
        params={
            "action": "query",
            "generator": "search",
            "gsrnamespace": 6,
            "gsrsearch": query,
            "gsrlimit": 5,
            "prop": "imageinfo",
            "iiprop": "url|mime",
            "iiurlwidth": 600,
            "format": "json",
        },
        headers=_WIKI_HEADERS,
    )
    if resp.status_code != 200:
        return []

    pages = (resp.json().get("query") or {}).get("pages") or {}
    candidates: List[str] = []
    for page in pages.values():
        infos = page.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        mime = (info.get("mime") or "").lower()
        if not mime.startswith("image/") or "svg" in mime:
            continue
        url = info.get("thumburl") or info.get("url")
        if url and url not in candidates:
            candidates.append(url)
    return candidates


async def detect_product_image(query: str, category: Optional[str] = None) -> Dict:
    """Detect real product image URLs from public web APIs given an item name."""
    cleaned = (query or "").strip()
    if not cleaned:
        fallback = _pick_local_fallback("", category)
        return {"query": "", "imageUrl": fallback, "candidates": [fallback], "source": "fallback"}

    search_term = f"{cleaned} {category.strip()}".strip() if category and category.strip() else cleaned
    cache_key = search_term.lower()
    if cache_key in _IMAGE_CACHE:
        return _IMAGE_CACHE[cache_key]

    candidates: List[str] = []
    source = "fallback"

    try:
        async with httpx.AsyncClient(timeout=8.0, headers=_HEADERS, follow_redirects=True) as client:
            is_book = bool(category and category.strip().lower() == "books")
            if is_book:
                candidates = await _search_openlibrary(client, cleaned)
                if candidates:
                    source = "openlibrary"

            if not candidates:
                candidates = await _search_bing(client, cleaned)
                if candidates:
                    source = "bing"

            if not candidates:
                candidates = await _search_openverse(client, cleaned)
                if candidates:
                    source = "openverse"

            if not candidates:
                candidates = await _search_wikimedia(client, cleaned)
                if candidates:
                    source = "wikimedia"
    except Exception as exc:
        logger.warning("Image auto-detection failed for '%s': %s", cleaned, exc)

    if not candidates:
        candidates = [_pick_local_fallback(search_term, category)]
        source = "fallback"

    result = {
        "query": cleaned,
        "imageUrl": candidates[0],
        "candidates": candidates,
        "source": source,
    }

    if len(_IMAGE_CACHE) >= _MAX_CACHE_ENTRIES:
        _IMAGE_CACHE.clear()
    _IMAGE_CACHE[cache_key] = result
    return result
