/* global __ENV, __VU, __ITER */
// P4.5: a burst of 500 signed GitHub push webhooks in one minute. Target: none lost (2xx), p95 < 1s.
// k6 run -e BASE_URL=https://staging.example.org -e WEBHOOK_SECRET=... -e REPO_ID=123 -e REPO=org/repo load/webhooks.js
// Use a staging App and repository: each delivery is real work for the worker (debounced into one assessment).
import http from 'k6/http';
import crypto from 'k6/crypto';
import { check } from 'k6';

export const options = {
  scenarios: {
    burst: {
      executor: 'constant-arrival-rate',
      rate: 500,
      timeUnit: '1m',
      duration: '1m',
      preAllocatedVUs: 50,
    },
  },
  thresholds: { http_req_failed: ['rate==0'], http_req_duration: ['p(95)<1000'] },
};

export default function () {
  const body = JSON.stringify({
    ref: 'refs/heads/main',
    after: crypto.sha1(`${__VU}-${__ITER}-${Date.now()}`, 'hex'),
    repository: { id: Number(__ENV.REPO_ID), full_name: __ENV.REPO, default_branch: 'main', private: false },
  });
  const sig = `sha256=${crypto.hmac('sha256', __ENV.WEBHOOK_SECRET, body, 'hex')}`;
  const res = http.post(`${__ENV.BASE_URL}/api/webhooks/github`, body, {
    headers: {
      'content-type': 'application/json',
      'x-github-event': 'push',
      'x-github-delivery': `load-${__VU}-${__ITER}-${Date.now()}`,
      'x-hub-signature-256': sig,
    },
  });
  check(res, { accepted: (r) => r.status >= 200 && r.status < 300 });
}
