import { FreeDailyPro, FreeDailyProError } from "../clients/node/index.js";

const api = new FreeDailyPro(); // reads FREEDAILYPRO_API_KEY if set
try {
  console.log(await api.slug("10 Tips for Better PDF Compression"));
  console.log(await api.caseConvert("quarterly revenue report", "title"));
} catch (e) {
  if (e instanceof FreeDailyProError && e.limitReached) {
    console.error(e.message); // the API's own message
    console.error("Add an API key or a pass at https://www.freedailypro.com/developers");
  } else {
    throw e;
  }
}
