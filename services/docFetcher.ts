const DOC_ID = '1CTzGCGxbywk4-11MlNzTFgCVvo2QSdX8Czw16CUZIYE';
const BASE_EXPORT_URL = `https://docs.google.com/document/d/${DOC_ID}/export?format=txt`;

export const fetchDocContent = async (): Promise<string> => {
  // Add timestamp to prevent caching
  const targetUrl = `${BASE_EXPORT_URL}&timestamp=${Date.now()}`;

  // List of proxies to try in order
  const proxies = [
    // CodeTabs is often very reliable for text content
    (url: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
    // AllOrigins
    (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    // CorsProxy.io
    (url: string) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
    // ThingProxy
    (url: string) => `https://thingproxy.freeboard.io/fetch/${encodeURIComponent(url)}`
  ];

  let lastError: any;

  for (const proxyGenerator of proxies) {
    try {
      const proxyUrl = proxyGenerator(targetUrl);
      console.log(`Fetching via proxy...`);
      
      const response = await fetch(proxyUrl);
      
      if (!response.ok) {
        console.warn(`Proxy returned ${response.status}`);
        continue; // Try next proxy
      }
      
      const text = await response.text();
      const trimmed = text.trim();

      // Validate content: Google Docs export=txt should be plain text.
      // If we get HTML, it's likely a login page or proxy error page.
      if (trimmed.toLowerCase().startsWith('<!doctype html>') || trimmed.toLowerCase().startsWith('<html')) {
         console.warn(`Proxy returned HTML instead of text (likely auth error or generic proxy landing page)`);
         continue;
      }

      if (!trimmed) {
        console.warn(`Proxy returned empty text`);
        continue;
      }

      return text;

    } catch (error) {
      console.warn(`Proxy attempt failed:`, error);
      lastError = error;
    }
  }

  // If we get here, all proxies failed
  console.error("All proxies failed to fetch the document.", lastError);
  throw new Error("Failed to fetch document. Please check your connection or try again later.");
};