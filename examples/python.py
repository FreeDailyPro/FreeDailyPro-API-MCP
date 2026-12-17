import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "clients", "python"))
from freedailypro import FreeDailyPro, FreeDailyProError  # noqa: E402

api = FreeDailyPro()  # reads FREEDAILYPRO_API_KEY if set
try:
    print(api.slug("10 Tips for Better PDF Compression"))
    print(api.case_convert("quarterly revenue report", "title"))
except FreeDailyProError as e:
    if e.limit_reached:
        print(e)  # the API's own message
        print("Add an API key or a pass at https://www.freedailypro.com/developers")
    else:
        raise
