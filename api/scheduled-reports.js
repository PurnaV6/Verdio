import { timingSafeEqual } from 'node:crypto';

// Requires CRON_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, REPORT_FROM_EMAIL on Vercel — all configured as of 2026-07-25.
function authorised(header, secret) {
  if(!secret) return false;
  const given=Buffer.from(String(header||'')); const expected=Buffer.from(`Bearer ${secret}`);
  return given.length===expected.length && timingSafeEqual(given,expected);
}
function escapeHtml(value = '') { return String(value).replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char])); }
function nextRun(cadence) { const date=new Date(); if(cadence==='weekly') date.setDate(date.getDate()+7); else date.setMonth(date.getMonth()+1); return date.toISOString(); }

const text = (value, max) => String(value ?? '').slice(0, max);
const score = value => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : '—');
const list = items => (Array.isArray(items) ? items : []).filter(item => item && typeof item === 'object').slice(0, 3)
  .map(item => `<li><strong>${escapeHtml(text(item.title, 200))}</strong> — ${escapeHtml(text(item.desc, 500))}</li>`).join('');

// A brief goes only to the schedule owner or to someone in their organisation. Addresses come from the
// sign-in records: the email column on organization_members is supplied by the app and is not proof.
async function accountEmail(url, headers, userId) {
  const response = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, { headers });
  if (!response.ok) throw new Error('account lookup failed');
  const user = await response.json();
  return user?.email_confirmed_at ? String(user.email || '').toLowerCase() : '';
}

async function recipientAllowed(url, headers, schedule) {
  const wanted = String(schedule.recipient_email || '').trim().toLowerCase();
  if (!wanted) return false;
  if (await accountEmail(url, headers, schedule.user_id) === wanted) return true;
  const own = await fetch(`${url}/rest/v1/organization_members?user_id=eq.${encodeURIComponent(schedule.user_id)}&select=organization_id`, { headers });
  if (!own.ok) throw new Error('membership lookup failed');
  const organisations = (await own.json()).map(row => row.organization_id);
  if (!organisations.length) return false;
  const members = await fetch(`${url}/rest/v1/organization_members?organization_id=in.(${organisations.map(encodeURIComponent).join(',')})&select=user_id&limit=50`, { headers });
  if (!members.ok) throw new Error('membership lookup failed');
  for (const member of await members.json()) {
    if (member.user_id !== schedule.user_id && await accountEmail(url, headers, member.user_id) === wanted) return true;
  }
  return false;
}

export default async function handler(req,res){
  if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
  if(!authorised(req.headers.authorization,process.env.CRON_SECRET)) return res.status(401).json({error:'Unauthorized'});
  const url=process.env.SUPABASE_URL; const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY; const resendKey=process.env.RESEND_API_KEY; const from=process.env.REPORT_FROM_EMAIL;
  if(!url||!serviceKey||!resendKey||!from) return res.status(503).json({error:'Scheduler environment is incomplete'});
  const headers={apikey:serviceKey,Authorization:`Bearer ${serviceKey}`,'Content-Type':'application/json'};
  const due=await fetch(`${url}/rest/v1/report_schedules?active=eq.true&next_run_at=lte.${encodeURIComponent(new Date().toISOString())}&select=*&order=next_run_at.asc&limit=50`,{headers});
  if(!due.ok) return res.status(502).json({error:'Unable to load schedules'});
  const schedules=await due.json(); const results=[];
  for(const schedule of schedules){
    // One bad row must not stop everyone else's reports.
    let status='failed';
    try {
      if(!await recipientAllowed(url,headers,schedule)) status='blocked_recipient';
      else {
        const snapshot=schedule.snapshot||{}; const dataset=text(schedule.dataset_key,120).replace(/[\r\n]+/g,' ');
        const sent=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resendKey}`,'Content-Type':'application/json'},body:JSON.stringify({from,to:[schedule.recipient_email],subject:`Verd.io executive brief — ${dataset}`,html:`<h1>Verd.io executive brief</h1><p>Dataset: <strong>${escapeHtml(dataset)}</strong></p><p>Business health: <strong>${score(snapshot.health)}/100</strong> · Data quality: <strong>${score(snapshot.quality)}/100</strong></p><h2>Priority risks</h2><ul>${list(snapshot.risks)||'<li>No material risks recorded.</li>'}</ul><h2>Recommended actions</h2><ul>${list(snapshot.recommendations)||'<li>No actions recorded.</li>'}</ul><p>This automated brief is based on the latest saved Verd.io snapshot.</p>`})});
        status=sent.ok?'delivered':'failed';
      }
    } catch { status='failed'; }
    try { await fetch(`${url}/rest/v1/report_schedules?id=eq.${encodeURIComponent(schedule.id)}`,{method:'PATCH',headers:{...headers,Prefer:'return=minimal'},body:JSON.stringify({last_run_at:new Date().toISOString(),last_status:status,next_run_at:nextRun(schedule.cadence),updated_at:new Date().toISOString()})}); }
    catch { /* the row stays due and is tried again tomorrow */ }
    results.push({id:schedule.id,status});
  }
  return res.status(200).json({processed:results.length,results});
}
