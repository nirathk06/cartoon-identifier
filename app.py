"""Cartoon Character Identifier — Flask backend powered by Gemini Vision REST API.

All uploaded images are processed strictly in memory and never saved to disk.
The GEMINI_API_KEY is read from the environment / .env file on the server only.
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
from pathlib import Path
from typing import Any

import requests
from flask import Flask, jsonify, render_template, request
from flask_cors import CORS
from PIL import Image, ImageOps, UnidentifiedImageError

BASE_DIR = Path(__file__).resolve().parent
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_IMAGE_DIMENSION = 1280
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif",
}
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
FALLBACK_GEMINI_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-flash-latest",
)


def load_dotenv_file(dotenv_path: Path) -> None:
    """Minimal, dependency-free .env loader that preserves existing env vars."""
    if not dotenv_path.is_file():
        return
    try:
        for raw_line in dotenv_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value
    except OSError:
        # Leave env unchanged if .env cannot be read
        pass


load_dotenv_file(BASE_DIR / ".env")

app = Flask(__name__, template_folder="templates", static_folder="static")
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES
CORS(app, resources={r"/api/*": {"origins": "*"}})


CHARACTER_PROMPT = """You are an expert cartoon, anime, animation, and comic book character identifier.
Carefully inspect the uploaded image and identify the main cartoon, anime, animated movie, comic, or game character shown.

Return ONLY a valid JSON object matching this exact schema (no markdown fences, no extra prose):
{
  "identified": true,
  "name": "Character's full well-known name",
  "series": "Title of the cartoon, anime, movie, or franchise",
  "confidence": 92,
  "confidence_label": "High",
  "description": "Engaging 2-3 sentence overview of who the character is and their role in the story.",
  "appearance": "Concise vivid description of their signature visual design, colors, outfit, and iconic traits.",
  "personality": "Concise description of their core personality traits, attitude, and motivations.",
  "special_powers": ["Power 1", "Power 2", "Power 3"],
  "abilities": ["Ability or skill 1", "Ability or skill 2", "Ability or skill 3"],
  "friends_or_team": ["Friend or team member 1", "Friend or team member 2", "Friend or team member 3"],
  "first_appearance": "Series episode, movie, comic issue, or year of first appearance.",
  "battle_profile": {
    "element": "one of: fire, lightning, water, ice, cosmic, shadow, energy, nature, wind, martial, tech",
    "primary_color": "#hex color matching the character's signature power or outfit",
    "secondary_color": "#complementary neon #hex color",
    "battle_style": "Short 2-4 word fighting style title (e.g. 'Solar Fist Brawler', 'Lightning Speedster', 'Cosmic Mage')",
    "signature_moves": [
      {"name": "Iconic Move 1", "effect": "beam"},
      {"name": "Iconic Move 2", "effect": "slash"},
      {"name": "Iconic Move 3", "effect": "burst"}
    ]
  }
}

Rules:
- For "signature_moves", include 3 iconic moves/attacks authentic to the character; "effect" MUST be one of: "beam", "slash", "lightning", "fire", "ice", "burst", "dash", or "vortex".
- If the image clearly shows a known cartoon/anime/animated/game character, set "identified" to true and give accurate, rich details.
- If the image does NOT show a recognizable cartoon/anime/fictional character (for example a blank image, random landscape, household object, or unidentifiable sketch), set "identified" to false, set "name" to "Unknown Character", set "series" to "Not Recognized", set "confidence" to a low number (0-30), set "confidence_label" to "Low", explain politely in "description", and use short helpful arrays or ["None identified"].
- "confidence" must be an integer from 0 to 100.
- "confidence_label" must be one of "Very High", "High", "Medium", or "Low".
- Keep each list between 2 and 6 concise items.
- Do not include markdown code blocks or commentary outside the JSON object.
"""


def get_api_key() -> str:
    return (os.environ.get("GEMINI_API_KEY") or "").strip()


def get_candidate_models() -> list[str]:
    configured = (os.environ.get("GEMINI_MODEL") or "").strip()
    models: list[str] = []
    if configured:
        models.append(configured)
    for model in FALLBACK_GEMINI_MODELS:
        if model not in models:
            models.append(model)
    return models


def normalize_image_in_memory(raw_bytes: bytes) -> tuple[bytes, str]:
    """Validate, auto-orient, resize if huge, and re-encode image in memory."""
    with Image.open(io.BytesIO(raw_bytes)) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
            rgba = img.convert("RGBA")
            background = Image.new("RGB", rgba.size, (12, 9, 32))
            background.paste(rgba, mask=rgba.split()[3])
            rgb_img = background
        else:
            rgb_img = img.convert("RGB")

        width, height = rgb_img.size
        if max(width, height) > MAX_IMAGE_DIMENSION:
            rgb_img.thumbnail((MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION), Image.Resampling.LANCZOS)

        output = io.BytesIO()
        rgb_img.save(output, format="JPEG", quality=88, optimize=True)
        return output.getvalue(), "image/jpeg"


def extract_json_payload(text: str) -> dict[str, Any]:
    """Extract and parse a JSON object from Gemini's text output."""
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    match = re.search(r"\{[\s\S]*\}", cleaned)
    if match:
        parsed = json.loads(match.group(0))
        if isinstance(parsed, dict):
            return parsed

    raise ValueError("Model response did not contain valid JSON.")


def sanitize_list(value: Any, fallback: str) -> list[str]:
    if isinstance(value, list):
        items = [str(item).strip() for item in value if str(item).strip()]
        return items[:8] if items else [fallback]
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    return [fallback]


def sanitize_character_result(data: dict[str, Any]) -> dict[str, Any]:
    try:
        confidence = int(round(float(data.get("confidence", 0))))
    except (TypeError, ValueError):
        confidence = 0
    confidence = max(0, min(100, confidence))

    label = str(data.get("confidence_label") or "").strip()
    if label not in ("Very High", "High", "Medium", "Low"):
        if confidence >= 85:
            label = "Very High"
        elif confidence >= 65:
            label = "High"
        elif confidence >= 40:
            label = "Medium"
        else:
            label = "Low"

    identified = bool(data.get("identified", confidence >= 40))

    return {
        "identified": identified,
        "name": str(data.get("name") or "Unknown Character").strip(),
        "series": str(data.get("series") or "Not Recognized").strip(),
        "confidence": confidence,
        "confidence_label": label,
        "description": str(
            data.get("description")
            or "No detailed description could be determined from this image."
        ).strip(),
        "appearance": str(
            data.get("appearance") or "Visual appearance details unavailable."
        ).strip(),
        "personality": str(
            data.get("personality") or "Personality details unavailable."
        ).strip(),
        "special_powers": sanitize_list(
            data.get("special_powers"), "None specifically listed"
        ),
        "abilities": sanitize_list(data.get("abilities"), "General animated abilities"),
        "friends_or_team": sanitize_list(
            data.get("friends_or_team"), "No known team members listed"
        ),
        "first_appearance": str(
            data.get("first_appearance") or "Unknown"
        ).strip(),
        "battle_profile": sanitize_battle_profile(data.get("battle_profile"), data),
    }


VALID_BATTLE_EFFECTS = {
    "beam",
    "slash",
    "lightning",
    "fire",
    "ice",
    "burst",
    "dash",
    "vortex",
}
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def sanitize_battle_profile(raw: Any, data: dict[str, Any]) -> dict[str, Any]:
    bp = raw if isinstance(raw, dict) else {}
    element = str(bp.get("element") or "energy").strip().lower()
    primary = str(bp.get("primary_color") or "").strip()
    secondary = str(bp.get("secondary_color") or "").strip()
    if not HEX_COLOR_RE.match(primary):
        primary = "#22d3ee"
    if not HEX_COLOR_RE.match(secondary):
        secondary = "#a855f7"

    battle_style = str(bp.get("battle_style") or "Dynamic Fighter").strip()

    moves: list[dict[str, str]] = []
    raw_moves = bp.get("signature_moves")
    if isinstance(raw_moves, list):
        for item in raw_moves[:4]:
            if isinstance(item, dict):
                m_name = str(item.get("name") or "").strip()
                m_effect = str(item.get("effect") or "burst").strip().lower()
                if m_effect not in VALID_BATTLE_EFFECTS:
                    m_effect = "burst"
                if m_name:
                    moves.append({"name": m_name, "effect": m_effect})

    if not moves:
        fallback_powers = sanitize_list(data.get("special_powers"), "Energy Strike")
        default_effects = ["beam", "slash", "burst"]
        for idx, power in enumerate(fallback_powers[:3]):
            moves.append({"name": power, "effect": default_effects[idx % len(default_effects)]})

    return {
        "element": element,
        "primary_color": primary,
        "secondary_color": secondary,
        "battle_style": battle_style,
        "signature_moves": moves,
    }


def call_gemini_vision(image_bytes: bytes, mime_type: str, api_key: str) -> dict[str, Any]:
    """Call Gemini REST generateContent endpoint with fallback model support."""
    encoded_image = base64.b64encode(image_bytes).decode("ascii")
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": CHARACTER_PROMPT},
                    {
                        "inline_data": {
                            "mime_type": mime_type,
                            "data": encoded_image,
                        }
                    },
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }

    last_error = "Gemini API request failed."
    last_status = 502

    for model_name in get_candidate_models():
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model_name}:generateContent"
        )
        try:
            response = requests.post(
                url,
                params={"key": api_key},
                json=payload,
                timeout=45,
            )
        except requests.Timeout:
            last_error = "The AI analysis timed out. Please try again with a clearer image."
            last_status = 504
            continue
        except requests.RequestException:
            last_error = "Unable to reach the Gemini AI service. Please check your internet connection."
            last_status = 502
            continue

        if response.status_code == 200:
            body = response.json()
            candidates = body.get("candidates") or []
            if not candidates:
                last_error = "The AI service returned no character prediction for this image."
                last_status = 502
                continue
            parts = (candidates[0].get("content") or {}).get("parts") or []
            text = "".join(part.get("text", "") for part in parts if isinstance(part, dict))
            if not text.strip():
                last_error = "The AI service returned an empty response."
                last_status = 502
                continue
            parsed = extract_json_payload(text)
            result = sanitize_character_result(parsed)
            result["model_used"] = model_name
            return result

        # Inspect error safely without echoing API key
        try:
            err_body = response.json()
            err_message = (err_body.get("error") or {}).get("message") or ""
        except ValueError:
            err_message = ""

        if response.status_code == 404 or (
            response.status_code == 400 and "not found" in err_message.lower()
        ):
            last_error = f"Model {model_name} unavailable."
            last_status = 502
            continue
        if response.status_code in (401, 403):
            raise PermissionError(
                "Invalid or unauthorized Gemini API key. Please check GEMINI_API_KEY in your .env file."
            )
        if response.status_code == 429:
            raise RuntimeError(
                "Gemini API rate limit reached. Please wait a moment and try again."
            )

        last_error = err_message or f"Gemini API returned status {response.status_code}."
        last_status = 502

    raise LookupError(f"{last_error} (status {last_status})")


@app.errorhandler(413)
def handle_file_too_large(_error: Exception):
    return jsonify({"error": "Image is too large. Please upload a file under 10 MB."}), 413


@app.route("/")
def index():
    return render_template("index.html")


def fetch_youtube_fight_scenes(query: str, max_results: int = 4) -> list[dict[str, Any]]:
    """Fetch real widescreen fight scene clips from YouTube search results."""
    try:
        resp = requests.get(
            "https://www.youtube.com/results",
            params={"search_query": query},
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) "
                    "Chrome/124.0.0.0 Safari/537.36"
                ),
                "Accept-Language": "en-US,en;q=0.9",
            },
            timeout=12,
        )
        if resp.status_code != 200:
            return []
    except requests.RequestException:
        return []

    match = re.search(r"var ytInitialData = (\{.*?\});</script>", resp.text)
    if not match:
        return []

    try:
        data = json.loads(match.group(1))
    except json.JSONDecodeError:
        return []

    results: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    def walk(node: Any) -> None:
        if len(results) >= max_results:
            return
        if isinstance(node, dict):
            vr = node.get("videoRenderer")
            if isinstance(vr, dict):
                vid = vr.get("videoId")
                if vid and vid not in seen_ids and len(vid) == 11:
                    # Extract title
                    title_runs = (vr.get("title") or {}).get("runs") or []
                    title = "".join(r.get("text", "") for r in title_runs).strip()

                    # Skip obvious Shorts or missing titles
                    length_text = (vr.get("lengthText") or {}).get("simpleText") or ""
                    if not title or "#shorts" in title.lower():
                        return

                    # Extract channel
                    owner_runs = (vr.get("ownerText") or {}).get("runs") or []
                    channel = "".join(r.get("text", "") for r in owner_runs).strip()

                    seen_ids.add(vid)
                    results.append(
                        {
                            "video_id": vid,
                            "title": title,
                            "channel": channel or "YouTube",
                            "duration": length_text or "Clip",
                            "thumbnail": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
                            "embed_url": f"https://www.youtube-nocookie.com/embed/{vid}?rel=0&modestbranding=1",
                            "watch_url": f"https://www.youtube.com/watch?v={vid}",
                        }
                    )
                return
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for item in node:
                walk(item)

    walk(data)
    return results


@app.route("/api/fight-scenes", methods=["GET"])
def fight_scenes():
    name = (request.args.get("name") or "").strip()
    series = (request.args.get("series") or "").strip()
    if not name or name.lower() == "unknown character":
        return jsonify({"scenes": [], "query": ""}), 200

    series_part = "" if not series or series.lower() == "not recognized" else f" {series}"
    query = f"{name}{series_part} best fight scene"
    scenes = fetch_youtube_fight_scenes(query, max_results=4)
    return jsonify({"scenes": scenes, "query": query}), 200


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify(
        {
            "status": "ok",
            "api_key_configured": bool(get_api_key()),
            "model": get_candidate_models()[0] if get_candidate_models() else DEFAULT_GEMINI_MODEL,
        }
    )


@app.route("/api/identify", methods=["POST"])
def identify_character():
    api_key = get_api_key()
    if not api_key:
        return (
            jsonify(
                {
                    "error": "GEMINI_API_KEY is not configured on the server. Add it to your .env file."
                }
            ),
            500,
        )

    uploaded = request.files.get("image")
    if uploaded is None or not uploaded.filename:
        return jsonify({"error": "Please select an image file to identify."}), 400

    mimetype = (uploaded.mimetype or "").lower()
    if mimetype and mimetype not in ALLOWED_MIME_TYPES:
        return (
            jsonify(
                {
                    "error": "Unsupported file format. Please upload a JPG, PNG, WEBP, or GIF image."
                }
            ),
            400,
        )

    raw_bytes = uploaded.read()
    if not raw_bytes:
        return jsonify({"error": "The uploaded file is empty."}), 400
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        return jsonify({"error": "Image is too large. Please upload a file under 10 MB."}), 413

    try:
        processed_bytes, processed_mime = normalize_image_in_memory(raw_bytes)
    except (UnidentifiedImageError, OSError, ValueError):
        return (
            jsonify(
                {
                    "error": "Could not read that file as a valid image. Please try another picture."
                }
            ),
            400,
        )

    try:
        character = call_gemini_vision(processed_bytes, processed_mime, api_key)
    except PermissionError as exc:
        return jsonify({"error": str(exc)}), 401
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 429
    except (ValueError, LookupError) as exc:
        return jsonify({"error": str(exc)}), 502
    finally:
        # Explicitly drop references to image buffers
        del raw_bytes
        del processed_bytes

    return jsonify(character), 200


if __name__ == "__main__":
    debug_mode = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="127.0.0.1", port=port, debug=debug_mode)
