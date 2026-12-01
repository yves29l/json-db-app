const MAX_PAYLOAD_BYTES = 4096;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowedOrigin = env.ALLOWED_ORIGIN;

    const corsHeaders = {
      'Access-Control-Allow-Origin': origin === allowedOrigin ? allowedOrigin : '',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // 1. Pré-vérification CORS
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // 2. Vérification de l'origine et de la méthode
    if (request.method !== 'POST' || origin !== allowedOrigin) {
      return new Response('Origine non autorisée', { status: 403, headers: corsHeaders });
    }

    // 3. Limitation de débit (max 20 requêtes / minute par IP contre la force brute)
    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (env.PIN_RATE_LIMITER) {
      const { success } = await env.PIN_RATE_LIMITER.limit({ key: clientIp });
      if (!success) {
        return new Response('Trop de tentatives. Réessayez dans une minute.', {
          status: 429,
          headers: corsHeaders
        });
      }
    }

    try {
      // 4. Contrôle strict de la taille du corps de requête (max 4 Ko)
      const contentLength = Number(request.headers.get('Content-Length') || 0);
      if (contentLength > MAX_PAYLOAD_BYTES) {
        return new Response('Payload trop volumineux', { status: 413, headers: corsHeaders });
      }

      const rawBody = await request.text();
      if (new TextEncoder().encode(rawBody).length > MAX_PAYLOAD_BYTES) {
        return new Response('Payload trop volumineux', { status: 413, headers: corsHeaders });
      }

      const clientPayload = JSON.parse(rawBody);

      // 5. Relais sécurisé vers Google Apps Script (ajout du secret serveur)
      const gscriptResponse = await fetch(env.GSCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...clientPayload,
          secret: env.GSCRIPT_SECRET
        })
      });

      const responseText = await gscriptResponse.text();
      let result;
      try {
        result = JSON.parse(responseText);
      } catch {
        console.error('[Erreur Apps Script non-JSON]', responseText.slice(0, 200));
        return new Response('Réponse invalide du serveur Google Apps Script.', {
          status: 502,
          headers: corsHeaders
        });
      }

      if (result.status !== 'ok') {
        const httpStatus = result.message?.includes('incorrect') ? 401 : 400;
        return new Response(result.message || 'Opération refusée.', {
          status: httpStatus,
          headers: corsHeaders
        });
      }

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });

    } catch (err) {
      return new Response(`Erreur Worker : ${err.message}`, { status: 400, headers: corsHeaders });
    }
  }
};
