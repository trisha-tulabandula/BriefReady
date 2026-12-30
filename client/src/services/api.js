// Central place for all HTTP calls from the React frontend to the Express backend.
// Never place API keys in this file—browser code is visible to every user.

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export async function checkServerHealth() {
  const response = await fetch(`${API_BASE_URL}/api/health`);

  if (!response.ok) {
    throw new Error(`Server responded with status ${response.status}`);
  }

  return response.json();
}

// Calls POST /api/analyze and returns the structured analysis payload.
// Throws a clear user-friendly Error carrying `code` and `details` on failure.
export async function analyzeClientRequest(clientRequest, { timeoutMs = 35000 } = {}) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ clientRequest }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeoutError = new Error(
        'The analysis request timed out. Please check your connection and try again.'
      );
      timeoutError.code = 'CLIENT_TIMEOUT';
      throw timeoutError;
    }

    const networkError = new Error(
      `Could not reach the BriefReady server at ${API_BASE_URL}. Make sure the backend is running, then retry.`
    );
    networkError.code = 'NETWORK_ERROR';
    throw networkError;
  } finally {
    window.clearTimeout(timeoutId);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    const parseError = new Error(
      `Server returned an unreadable response (status ${response.status}).`
    );
    parseError.code = 'INVALID_SERVER_RESPONSE';
    throw parseError;
  }

  if (!response.ok || !payload?.success) {
    const apiError = new Error(
      payload?.error?.message || `Analysis failed with status ${response.status}.`
    );
    apiError.code = payload?.error?.code || 'API_ERROR';
    apiError.details = payload?.error?.details || null;
    apiError.status = response.status;
    throw apiError;
  }

  return payload.data;
}
