import { cloudAPI } from "../server/cloud-api.mjs";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/"))
      return cloudAPI(request, { hosting: "cloudflare" });
    return env.ASSETS.fetch(request);
  },
};
