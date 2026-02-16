(() => {
  if (window.__ytacBridgeLoaded) return;
  window.__ytacBridgeLoaded = true;

  const getCookie = (name) => {
    const match = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()\[\]\\/\+^])/g, '\\$1') + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  };

  const sha1 = async (message) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-1', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  window.addEventListener('message', async (event) => {
    if (event.source !== window) return;
    const data = event.data || {};
    if (data.type !== 'YTAC_PAGE_REQUEST') return;

    const { requestId, payload, editUrl } = data;

    try {
      const ytcfg = window.ytcfg?.data_ || {};
      const context = ytcfg.INNERTUBE_CONTEXT || payload.context || {};
      const apiKey = ytcfg.INNERTUBE_API_KEY || '';
      const url = apiKey && !editUrl.includes('key=')
        ? (editUrl + '&key=' + encodeURIComponent(apiKey))
        : editUrl;

      const headers = {
        'Content-Type': 'application/json',
        'X-Youtube-Client-Name': String(ytcfg.INNERTUBE_CONTEXT_CLIENT_NAME || context?.client?.clientName || 62),
        'X-Youtube-Client-Version': context?.client?.clientVersion || ytcfg.INNERTUBE_CLIENT_VERSION || '1.20260211.03.00',
        'X-Origin': window.location.origin
      };

      if (ytcfg.SESSION_INDEX !== undefined) headers['X-Goog-AuthUser'] = String(ytcfg.SESSION_INDEX);
      if (ytcfg.PAGE_ID) headers['X-Goog-PageId'] = ytcfg.PAGE_ID;
      if (ytcfg.VISITOR_DATA) headers['X-Goog-Visitor-Id'] = ytcfg.VISITOR_DATA;
      if (ytcfg.INNERTUBE_API_KEY) headers['X-Goog-Api-Key'] = ytcfg.INNERTUBE_API_KEY;
      if (ytcfg.ID_TOKEN) headers['X-Youtube-Identity-Token'] = ytcfg.ID_TOKEN;
      if (ytcfg.PAGE_CL) headers['X-YouTube-Page-CL'] = String(ytcfg.PAGE_CL);
      if (ytcfg.PAGE_BUILD_LABEL) headers['X-YouTube-Page-Label'] = ytcfg.PAGE_BUILD_LABEL;

      const sapisid = getCookie('SAPISID') || getCookie('__Secure-3PAPISID') || getCookie('__Secure-1PAPISID');
      if (sapisid) {
        const origin = window.location.origin;
        const timestamp = Math.floor(Date.now() / 1000);
        const hash = await sha1(timestamp + ' ' + sapisid + ' ' + origin);
        headers['Authorization'] = 'SAPISIDHASH ' + timestamp + '_' + hash;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error('API error: ' + response.status + (text ? ' - ' + text : ''));
      }

      const result = await response.json();
      window.postMessage({ type: 'YTAC_PAGE_RESPONSE', requestId, result }, '*');
    } catch (error) {
      window.postMessage({ type: 'YTAC_PAGE_RESPONSE', requestId, error: error.message || String(error) }, '*');
    }
  });
})();
