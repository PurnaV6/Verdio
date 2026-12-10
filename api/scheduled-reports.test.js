import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from './scheduled-reports.js';

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; } };
}

const ok = body => ({ ok: true, json: async () => body });
const originalEnv = { ...process.env };
let schedules; let accounts; let members; let emails; let patches;

beforeEach(() => {
  Object.assign(process.env, { CRON_SECRET: 'cron', SUPABASE_URL: 'https://supabase.test', SUPABASE_SERVICE_ROLE_KEY: 'service', RESEND_API_KEY: 'resend', REPORT_FROM_EMAIL: 'reports@example.com' });
  accounts = { owner: 'owner@example.com', mate: 'mate@example.com' };
  members = [{ user_id: 'owner', organization_id: 'org' }, { user_id: 'mate', organization_id: 'org' }];
  schedules = []; emails = []; patches = {};
  vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
    const address = String(url);
    if (address.includes('/auth/v1/admin/users/')) {
      const id = address.split('/').pop();
      return ok({ email: accounts[id], email_confirmed_at: '2026-01-01T00:00:00Z' });
    }
    if (address.includes('organization_members?user_id=')) return ok(members.filter(m => address.includes(`user_id=eq.${m.user_id}&`)));
    if (address.includes('organization_members?organization_id=')) return ok(members);
    if (address === 'https://api.resend.com/emails') { emails.push(JSON.parse(options.body)); return ok({}); }
    if (options.method === 'PATCH') { patches[address.split('id=eq.')[1]] = JSON.parse(options.body); return ok({}); }
    return ok(schedules);
  }));
});

afterEach(() => { vi.unstubAllGlobals(); process.env = { ...originalEnv }; });

const row = (id, extra = {}) => ({ id, user_id: 'owner', dataset_key: 'sales.csv', cadence: 'weekly', recipient_email: 'owner@example.com', snapshot: {}, ...extra });
async function run() {
  const res = response();
  await handler({ method: 'GET', headers: { authorization: 'Bearer cron' } }, res);
  return res;
}

describe('scheduled reports', () => {
  it('sends to the schedule owner and to a team member', async () => {
    schedules = [row('a'), row('b', { recipient_email: 'Mate@example.com' })];
    const res = await run();
    expect(res.body.results.map(r => r.status)).toEqual(['delivered', 'delivered']);
    expect(emails).toHaveLength(2);
  });

  it('does not send to an outside address, and moves the schedule on', async () => {
    schedules = [row('a', { recipient_email: 'stranger@example.net' })];
    const res = await run();
    expect(res.body.results[0].status).toBe('blocked_recipient');
    expect(emails).toHaveLength(0);
    expect(patches.a.next_run_at).toBeTruthy();
  });

  it('never puts saved markup into the email', async () => {
    schedules = [row('a', { dataset_key: 'a\r\nBcc: x', snapshot: { health: '<a href=x>click</a>', quality: 90, risks: [{ title: '<img src=x>', desc: 'd' }] } })];
    await run();
    expect(emails[0].html).not.toContain('<a href');
    expect(emails[0].html).not.toContain('<img');
    expect(emails[0].subject).not.toMatch(/[\r\n]/);
  });

  it('keeps going when one saved schedule is malformed', async () => {
    schedules = [row('bad', { snapshot: { risks: 'not a list', recommendations: [null, 5] } }), row('good')];
    accounts.owner = 'owner@example.com';
    const res = await run();
    expect(res.statusCode).toBe(200);
    expect(res.body.results.map(r => r.id)).toEqual(['bad', 'good']);
    expect(emails).toHaveLength(2);
  });

  it('records a failure for one schedule without stopping the next', async () => {
    delete accounts.mate;
    schedules = [row('broken', { user_id: 'ghost' }), row('good')];
    fetch.mockImplementationOnce(async () => ok(schedules)).mockImplementationOnce(async () => { throw new Error('network'); });
    const res = await run();
    expect(res.body.results.map(r => r.status)).toEqual(['failed', 'delivered']);
  });
});
