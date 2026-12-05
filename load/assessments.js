/* global __ENV, __VU, __ITER */
// P4.5: 20 concurrent assessments. Target: all complete; queue age back to 0 within 10 minutes (watch /api/v1/ops/metrics).
// k6 run -e BASE_URL=... -e SESSION=<owner session token> -e PROJECT_IDS=id1,id2,...(20) load/assessments.js
// Each project needs a linked staging repository. The 5-minute reassess cooldown applies per project.
import http from 'k6/http';
import { check } from 'k6';

const ids = (__ENV.PROJECT_IDS || '').split(',').filter(Boolean);
export const options = {
  scenarios: { start: { executor: 'per-vu-iterations', vus: ids.length || 1, iterations: 1 } },
  thresholds: { checks: ['rate==1'] },
};

export default function () {
  const id = ids[__VU - 1];
  const res = http.post(`${__ENV.BASE_URL}/api/v1/projects/${id}/assessments`, '{}', {
    headers: {
      'content-type': 'application/json',
      origin: __ENV.BASE_URL,
      cookie: `__Host-authjs.session-token=${__ENV.SESSION}`,
    },
  });
  check(res, { queued: (r) => r.status === 202 || r.status === 201 });
}
