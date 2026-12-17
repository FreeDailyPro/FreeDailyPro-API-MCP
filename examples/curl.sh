#!/usr/bin/env bash
# Works without a key. The API limits keyless calls per IP.
curl -s -X POST https://api.freedailypro.com/v1/text/slug \
  -H 'content-type: application/json' \
  -d '{"text":"10 Tips for Better PDF Compression"}'
echo

# With a key, every endpoint is available:
#   export FREEDAILYPRO_API_KEY=your_key
curl -s -X POST https://api.freedailypro.com/v1/text/word-count \
  -H 'content-type: application/json' \
  ${FREEDAILYPRO_API_KEY:+-H "x-api-key: $FREEDAILYPRO_API_KEY"} \
  -d '{"text":"The quick brown fox jumps over the lazy dog."}'
echo
