"""Small Python client for the FreeDailyPro API. Standard library only.

The key comes from the argument or the FREEDAILYPRO_API_KEY environment variable.
"""
import json
import os
import urllib.error
import urllib.request

BASE_URL = "https://api.freedailypro.com"


class FreeDailyProError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status

    @property
    def limit_reached(self):
        """True when the API says a usage limit was reached (HTTP 429)."""
        return self.status == 429


class FreeDailyPro:
    def __init__(self, api_key=None, base_url=BASE_URL, timeout=30):
        self.api_key = api_key or os.environ.get("FREEDAILYPRO_API_KEY") or None
        self.base_url = base_url
        self.timeout = timeout

    def post(self, path, body=None):
        """POST JSON to a /v1 path, for example post("/v1/text/slug", {"text": "Hello"})."""
        headers = {"content-type": "application/json"}
        if self.api_key:
            headers["x-api-key"] = self.api_key
        req = urllib.request.Request(self.base_url + path, data=json.dumps(body or {}).encode(), headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as res:
                return json.loads(res.read().decode())
        except urllib.error.HTTPError as e:
            text = e.read().decode(errors="replace")
            try:
                msg = json.loads(text).get("error", text)
            except (ValueError, AttributeError):
                msg = text
            raise FreeDailyProError(e.code, str(msg)[:500]) from None

    # Endpoints that answer without a key (rate limited per IP by the API).
    def word_count(self, text, words_per_minute=None):
        body = {"text": text}
        if words_per_minute:
            body["wordsPerMinute"] = words_per_minute
        return self.post("/v1/text/word-count", body)

    def slug(self, text, **options):
        return self.post("/v1/text/slug", {"text": text, **options})

    def case_convert(self, text, to):
        return self.post("/v1/text/case-convert", {"text": text, "case": to})
