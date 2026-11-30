from starlette.requests import Request
from app.services.analytics_collector import parse_geolocation

def request(headers=(),host='127.0.0.1'):
    return Request({'type':'http','headers':headers,'client':(host,1000)})

def test_missing_or_untrusted_geography_is_unknown(monkeypatch):
    monkeypatch.delenv('QRSTUDIO_TRUSTED_PROXY_IPS',raising=False)
    assert parse_geolocation(request())=={'country':'Unknown','city':'Unknown'}
    assert parse_geolocation(request([(b'cf-ipcountry',b'US'),(b'cf-ipcity',b'New York')]))=={'country':'Unknown','city':'Unknown'}

def test_trusted_proxy_geography_is_bounded_and_missing_city_is_unknown(monkeypatch):
    monkeypatch.setenv('QRSTUDIO_TRUSTED_PROXY_IPS','127.0.0.1/32,invalid')
    assert parse_geolocation(request([(b'cf-ipcountry',b'IN'),(b'cf-ipcity',b'Mumbai')]))=={'country':'IN','city':'Mumbai'}
    assert parse_geolocation(request([(b'x-country-code',b'IN')]))=={'country':'IN','city':'Unknown'}
    assert parse_geolocation(request([(b'cf-ipcountry',b'XX'),(b'cf-ipcity',b'Unknown')]))=={'country':'Unknown','city':'Unknown'}
