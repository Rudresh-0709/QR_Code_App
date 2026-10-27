"""Exercise real ASGI routing, multipart parsing, errors and response headers without sockets."""
import io
import json
import httpx
import pytest
from PIL import Image
from app.main import app


def asgi_request(request):
    body = request.read()
    sent = []
    consumed = False

    async def receive():
        nonlocal consumed
        if consumed:
            return {"type": "http.disconnect"}
        consumed = True
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        sent.append(message)

    scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
             "method": request.method, "scheme": request.url.scheme,
             "path": request.url.path, "raw_path": request.url.raw_path.split(b"?")[0],
             "query_string": request.url.query, "root_path": "",
             "headers": [(key.lower(), value) for key, value in request.headers.raw], "server": ("testserver", 80), "client": ("127.0.0.1", 1234)}
    coroutine = app(scope, receive, send)
    try:
        coroutine.send(None)
    except StopIteration:
        pass
    else:
        raise AssertionError("This asynchronous route unexpectedly suspended; use normal TestClient outside this sandbox.")
    finally:
        coroutine.close()
    start = next(message for message in sent if message["type"] == "http.response.start")
    data = b"".join(message.get("body", b"") for message in sent if message["type"] == "http.response.body")
    return httpx.Response(start["status"], headers=start["headers"], content=data, request=request)


def test_real_multipart_content_and_cors_contract():
    response = asgi_request(httpx.Request("POST", "http://testserver/api/center-logo/generate?format=json",
        headers={"Origin": "http://localhost:5173"},
        data={"content_type": "text", "payload_json": json.dumps({"text": "  नमस्ते 世界  "}), "validation_level": "none", "output_resolution": "600"}))
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["report"]["payload"] == "  नमस्ते 世界  "
    assert body["report"]["validation"]["status"] == "not_checked"
    assert body["artifact_id"] and body["artifact_fingerprint"]
    assert response.headers["access-control-allow-origin"] in ("*", "http://localhost:5173")


def test_real_multipart_silhouette_upload():
    buffer = io.BytesIO()
    Image.new("RGBA", (100, 100), "black").save(buffer, format="PNG")
    response = asgi_request(httpx.Request("POST", "http://testserver/api/shape-qr/generate?format=json",
        data={"payload": "https://example.com", "output_resolution": "500", "tile_size": "100", "skip_scan_validation": "true", "gradient_enabled": "false"},
        files={"logo": ("square.png", buffer.getvalue(), "image/png")}))
    assert response.status_code == 200, response.text
    assert response.json()["report"]["scan_status"] == "not_checked"
    assert response.json()["report"]["scan_attempted"] == 0


@pytest.mark.parametrize("data,expected", [
    ({"payload": "https://example.com", "output_resolution": "bad"}, 422),
    ({"payload": "https://example.com", "gradient_stops_json": "[broken"}, 400),
    ({"content_type": "wifi", "payload_json": json.dumps({"ssid": ""})}, 400),
    ({"payload": "https://example.com", "module_scale": "nan"}, 400),
])
def test_http_validation_errors_are_not_successes(data, expected):
    response = asgi_request(httpx.Request("POST", "http://testserver/api/center-logo/generate?format=json", data=data))
    assert response.status_code == expected
    assert "detail" in response.json()
