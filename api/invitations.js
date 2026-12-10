import { resolveTrustedOrigin } from './_lib/origin.js';

const COOLDOWN_MS=60_000;
const timeout=()=>AbortSignal.timeout(10_000);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));

// One send per invitation per minute. The claim is a single conditional PATCH, so parallel
// requests cannot both pass. Until the last_sent_at migration is applied PostgREST rejects the
// filter; that case lets the email through rather than breaking invitations.
async function claimSend(url,serviceKey,id){
  const cutoff=new Date(Date.now()-COOLDOWN_MS).toISOString();
  const claim=await fetch(`${url}/rest/v1/organization_invitations?id=eq.${encodeURIComponent(id)}&or=(last_sent_at.is.null,last_sent_at.lt.${encodeURIComponent(cutoff)})`,{method:'PATCH',headers:{apikey:serviceKey,Authorization:`Bearer ${serviceKey}`,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({last_sent_at:new Date().toISOString()}),signal:timeout()});
  if(!claim.ok)return true;
  const rows=await claim.json();
  return !Array.isArray(rows)||rows.length>0;
}

export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  const url=process.env.SUPABASE_URL;const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;const resendKey=process.env.RESEND_API_KEY;const from=process.env.REPORT_FROM_EMAIL;
  if(!url||!serviceKey||!resendKey||!from)return res.status(503).json({error:'Invitation email service is not configured'});
  const accessToken=(req.headers.authorization||'').replace(/^Bearer\s+/,'');if(!accessToken)return res.status(401).json({error:'Authentication required'});
  const anonKey=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||serviceKey;
  const userResponse=await fetch(`${url}/auth/v1/user`,{headers:{apikey:anonKey,Authorization:`Bearer ${accessToken}`},signal:timeout()});if(!userResponse.ok)return res.status(401).json({error:'Invalid session'});const user=await userResponse.json();if(typeof user?.id!=='string'||!user.id)return res.status(401).json({error:'Invalid session'});
  const invitationId=req.body?.invitationId;if(!invitationId)return res.status(400).json({error:'Invitation id required'});
  const query=await fetch(`${url}/rest/v1/organization_invitations?id=eq.${encodeURIComponent(invitationId)}&invited_by=eq.${encodeURIComponent(user.id)}&select=id,email,role,token,expires_at,organizations(name)`,{headers:{apikey:serviceKey,Authorization:`Bearer ${serviceKey}`}});const invitations=await query.json();const invitation=invitations?.[0];if(!invitation)return res.status(404).json({error:'Invitation not found'});
  const origin=resolveTrustedOrigin(req);if(!origin)return res.status(500).json({error:'Invitations are not configured'});const link=`${origin}/?invite=${invitation.token}`;
  if(!await claimSend(url,serviceKey,invitation.id))return res.status(429).json({error:'This invitation was just sent. Wait a minute before sending it again.'});
  const sent=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resendKey}`,'Content-Type':'application/json'},body:JSON.stringify({from,to:[invitation.email],subject:`You’re invited to ${invitation.organizations?.name||'Verd.io'}`,html:`<h1>Join ${escapeHtml(invitation.organizations?.name||'the Verd.io workspace')}</h1><p>You have been invited as <strong>${escapeHtml(invitation.role)}</strong>.</p><p><a href="${link}">Accept invitation</a></p><p>This invitation expires ${new Date(invitation.expires_at).toUTCString()}.</p>`})});
  if(!sent.ok)return res.status(502).json({error:'Email provider rejected the invitation'});return res.status(200).json({delivered:true});
}
