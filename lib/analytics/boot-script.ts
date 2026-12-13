/**
 * THE INLINE SCRIPT THAT LOADS THE cro9.com TRACKER — rendered into <head> by
 * app/layout.tsx on every host except app.0ncore.com, and it then decides in
 * the browser, because the root layout cannot see the request path (middleware
 * sets no path header).
 *
 * It does three things, in order, and stops at the first that does not apply:
 *
 *   1. Host gate. Only www.0ncore.com and 0ncore.com. The vault host and Vercel
 *      previews used to write into the marketing numbers under the same keys.
 *   2. Path gate. Not on signed-in pages served from www (config.ts
 *      SIGNED_IN_PATH_PREFIXES, which mirrors middleware's protected list).
 *   3. On a marketing page:
 *        - write the first-party touch cookie (0nc_attr) unless Global Privacy
 *          Control is on: first touch write-once, latest touch replaced only
 *          when this landing carried an outside referrer or a campaign tag;
 *        - define window.cro9(event, data) as a forwarder to CRO9.track(), so
 *          the hero's beat markers (components/home/HeroMotion.tsx calls that
 *          old embed function) reach the product tracker. Calls made before the
 *          tracker arrives are held, at most 50, for at most 10 seconds;
 *        - inject https://www.cro9.com/cro9-tracker.js with the site's public
 *          api key. data-auto-identify="false": the tracker would otherwise copy
 *          the email typed into the sign-up form into CRO9. data-auto-conversions
 *          ="false": every form submit (the login form included) would count as a
 *          conversion; this site sends its one conversion, sign_up, from the
 *          server when the account is confirmed.
 *
 * No timers run at rest: the only interval is the 10-second wait for the
 * tracker, and it clears itself.
 */

import {
  ATTRIBUTION_COOKIE,
  CRO9_COLLECT_ENDPOINT,
  CRO9_CONSENT_MODE,
  CRO9_SITE_API_KEY,
  CRO9_TRACKER_SRC,
  MARKETING_HOST_RE,
  SIGNED_IN_PATH_PREFIXES,
} from './config'
import { CLICK_ID_KEYS, UTM_KEYS } from './attribution'

// Referrers that are a hand-off, not a source: payment and captcha round trips.
// OAuth returns land on signed-in paths, which never reach the touch code.
const HANDOFF_REFERRER_RE = /(^|\.)(stripe\.com|hcaptcha\.com|0ncore\.com)$/

export function trackerBootScript(): string {
  const j = JSON.stringify
  return `(function(){try{
var h=location.hostname,p=location.pathname;
if(!${MARKETING_HOST_RE.toString()}.test(h))return;
var s=${j(SIGNED_IN_PATH_PREFIXES)};
for(var i=0;i<s.length;i++){if(p===s[i]||p.indexOf(s[i]+'/')===0)return;}
var dom=/(^|\\.)0ncore\\.com$/.test(h)?'; domain=.0ncore.com':'',sec=location.protocol==='https:'?'; Secure':'';
if(navigator.globalPrivacyControl!==true){try{
var q=new URLSearchParams(location.search),u={},c={},has=false,uk=${j(UTM_KEYS)},ck=${j(CLICK_ID_KEYS)};
for(i=0;i<uk.length;i++){var v=q.get(uk[i]);if(v){u[uk[i]]=v.slice(0,150);has=true;}}
for(i=0;i<ck.length;i++){var w=q.get(ck[i]);if(w){c[ck[i]]=w.slice(0,300);has=true;}}
var r=null;if(document.referrer){try{var ru=new URL(document.referrer);if(!${HANDOFF_REFERRER_RE.toString()}.test(ru.hostname)){r=(ru.origin+ru.pathname).slice(0,300);has=true;}}catch(e){}}
var t={l:p.slice(0,200),r:r,u:u,c:c,t:new Date().toISOString()},cur=null;
var m=document.cookie.match(/(?:^|;\\s*)${ATTRIBUTION_COOKIE}=([^;]*)/);if(m){try{cur=JSON.parse(decodeURIComponent(m[1]));}catch(e){}}
var write=false;if(!cur||!cur.ft){cur={ft:t,lt:t};write=true;}else if(has){cur.lt=t;write=true;}
if(write)document.cookie='${ATTRIBUTION_COOKIE}='+encodeURIComponent(JSON.stringify(cur))+'; path=/; max-age=7776000; SameSite=Lax'+dom+sec;
}catch(e){}}
var held=[];
if(typeof window.cro9!=='function'){window.cro9=function(e,d){try{var C=window.CRO9;if(C&&C.track){C.track(String(e),d||{});}else if(held.length<50){held.push([String(e),d||{}]);}}catch(x){}};}
var el=document.createElement('script');el.async=true;el.src=${j(CRO9_TRACKER_SRC)};
el.setAttribute('data-api-key',${j(CRO9_SITE_API_KEY)});
el.setAttribute('data-endpoint',${j(CRO9_COLLECT_ENDPOINT)});
el.setAttribute('data-consent-mode',${j(CRO9_CONSENT_MODE)});
el.setAttribute('data-auto-identify','false');
el.setAttribute('data-auto-conversions','false');
el.onload=function(){var n=0,tm=setInterval(function(){var C=window.CRO9;if(C&&C.track){clearInterval(tm);while(held.length){var a=held.shift();try{C.track(a[0],a[1]);}catch(x){}}}else if(++n>40){clearInterval(tm);held.length=0;}},250);};
(document.head||document.documentElement).appendChild(el);
}catch(e){}})();`
}
