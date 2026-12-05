/* global __ENV, __VU, __ITER */
// P4.5: public explore and API under load. Target: p95 < 1s, < 1% errors.
// k6 run -e BASE_URL=https://staging.example.org load/public.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL;
export const options = {
  scenarios: {
    browse: {
      executor: 'ramping-vus',
      stages: [
        { duration: '1m', target: 50 },
        { duration: '3m', target: 50 },
        { duration: '30s', target: 0 },
      ],
    },
  },
  thresholds: {
    'http_req_duration{kind:page}': ['p(95)<1000'],
    'http_req_duration{kind:api}': ['p(95)<1000'],
    http_req_failed: ['rate<0.01'],
  },
};
const QUERIES = ['water', 'health', 'education', 'maps', 'records', ''];

export default function () {
  const q = QUERIES[Math.floor(Math.random() * QUERIES.length)];
  check(http.get(`${BASE}/explore?q=${q}`, { tags: { kind: 'page' } }), {
    'explore 200': (r) => r.status === 200,
  });
  check(http.get(`${BASE}/api/v1/public/projects?q=${q}&page=1`, { tags: { kind: 'api' } }), {
    'projects 200': (r) => r.status === 200,
  });
  check(http.get(`${BASE}/api/v1/public/tasks`, { tags: { kind: 'api' } }), {
    'tasks 200': (r) => r.status === 200,
  });
  sleep(1);
}
