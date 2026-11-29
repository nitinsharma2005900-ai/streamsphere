from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app, INTERNAL_API_KEY, STORAGE_DIR

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["ok"] is True


def test_recommendations_cold_start_and_personalized():
    catalog = [
        {"id": "c1", "title": "A", "categories": ["sci-fi-cyberpunk"], "trending_score": 80, "imdb_rating": 8.0},
        {"id": "c2", "title": "B", "categories": ["epic-fantasy"], "trending_score": 95, "imdb_rating": 8.5},
        {"id": "c3", "title": "C", "categories": ["sci-fi-cyberpunk"], "trending_score": 70, "imdb_rating": 7.5},
    ]

    # Cold-start user
    cold = client.post("/api/recommendations/rank", json={"user_id": "u0", "catalog": catalog, "limit": 2})
    assert cold.status_code == 200
    assert cold.json()["cold_start"] is True
    assert cold.json()["recommendations"][0]["content_id"] == "c2"

    # Personalized user who watched sci-fi
    warm = client.post(
        "/api/recommendations/rank",
        json={
            "user_id": "u1",
            "watched_content_ids": ["c3"],
            "watched_categories": ["sci-fi-cyberpunk"],
            "catalog": catalog,
            "limit": 2,
        },
    )
    assert warm.status_code == 200
    assert warm.json()["cold_start"] is False
    assert warm.json()["recommendations"][0]["content_id"] == "c1"


def test_media_process_auth_and_error_paths():
    # Missing internal key -> 401
    unauth = client.post(
        "/api/media/process",
        json={"asset_id": "asset-1", "storage_key": "streams/streamsphere-sample.mp4", "idempotency_key": "k1"},
    )
    assert unauth.status_code == 401

    # Missing file -> 404
    missing = client.post(
        "/api/media/process",
        headers={"X-Internal-Key": INTERNAL_API_KEY},
        json={"asset_id": "asset-1", "storage_key": "streams/does-not-exist.mp4", "idempotency_key": "k-missing"},
    )
    assert missing.status_code == 404


def test_generate_sample_and_process_idempotency():
    gen = client.post("/api/media/generate-sample", headers={"X-Internal-Key": INTERNAL_API_KEY})
    assert gen.status_code == 200
    assert (STORAGE_DIR / "streams" / "streamsphere-sample.mp4").exists()

    p1 = client.post(
        "/api/media/process",
        headers={"X-Internal-Key": INTERNAL_API_KEY},
        json={"asset_id": "sample-asset", "storage_key": "streams/streamsphere-sample.mp4", "idempotency_key": "idem-1"},
    )
    assert p1.status_code == 200
    assert p1.json()["deduplicated"] is False
    assert p1.json()["metadata"]["width"] == 1280

    p2 = client.post(
        "/api/media/process",
        headers={"X-Internal-Key": INTERNAL_API_KEY},
        json={"asset_id": "sample-asset", "storage_key": "streams/streamsphere-sample.mp4", "idempotency_key": "idem-1"},
    )
    assert p2.status_code == 200
    assert p2.json()["deduplicated"] is True
