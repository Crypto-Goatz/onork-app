import { NextResponse } from 'next/server'
import { resolveBlogTargets } from '@/lib/crm/blog'
import { crmGet } from '@/lib/crm'
import { createClient } from '@/lib/supabase/server'
import { verifyAppJwt, bearer } from '@/lib/auth/app-jwt'
import { canUseLocation } from '@/lib/crm/owned-locations'
import { agencyCanUseLocation } from '@/lib/crm/app-jwt-location'
import { resolveToken } from '@/lib/0n-token'

/**
 * What can this account actually receive?
 *
 * WHY THIS EXISTS AS ITS OWN ROUTE. `POST /blogs/posts` requires a blog site, an
 * author and a category — and none of the three can be created through the API.
 * Miss any one and the platform answers with a bare 422 that reads like a
 * permissions failure, sending you off to check scopes for twenty minutes.
 *
 * Asking first turns that into a sentence: "this blog has no author, add one in
 * the CRM." Cheap to call, and it is the difference between a promise we can
 * keep and one we cannot.
 */
export async function GET(req: Request) {
  const locationId = (new URL(req.url).searchParams.get('locationId') || '').trim()
  if (!locationId) {
    return NextResponse.json({ error: 'locationId is required.' }, { status: 400 })
  }

  // 2026-12-12: this answered anyone, with no session, for any location — a
  // live probe read the house account's blog and products with no login. Now:
  // an app JWT for one of that agency's own sub-accounts, a 0n_ account token
  // whose owner owns the location, or a signed-in person who owns it (admins
  // pass canUseLocation).
  //
  // The 0n_ token path is for 0n3's "0n AI Website Editor" service, which calls
  // render_targets with `Bearer <onToken>` (0n3/catalog.js website_builder).
  // resolveToken checks the format, the profile or api_tokens row, and the
  // embedded user hash; an unknown token is a 401, never an anonymous pass.
  const raw = bearer(req)
  const jwt = verifyAppJwt(raw)
  let allowed = false
  if (raw && raw.startsWith('0n_')) {
    const r = await resolveToken(raw)
    if (!r.valid || !r.userId) {
      return NextResponse.json({ error: 'That 0n key is not valid.' }, { status: 401 })
    }
    allowed = await canUseLocation(r.userId, locationId)
  } else if (jwt.ok) {
    allowed = await agencyCanUseLocation(jwt.claims, locationId)
  } else {
    const supabase = await createClient()
    const user = (await supabase.auth.getSession()).data.session?.user ?? null
    if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 })
    allowed = await canUseLocation(user.id, locationId)
  }
  if (!allowed) {
    return NextResponse.json({ error: 'That CRM account is not connected to your account.' }, { status: 403 })
  }

  const blog = await resolveBlogTargets(locationId)

  // The store has no equivalent prerequisite chain — products can be created
  // against a bare location — so this is a reachability check, not a readiness one.
  let store: { ready: boolean; detail: string }
  try {
    const res = await crmGet('/products/?limit=1', locationId)
    store = res.ok
      ? { ready: true, detail: 'Products API reachable. Products, prices and collections can be created.' }
      : { ready: false, detail: `Products API returned ${res.status}. Check the install carries products.write.` }
  } catch (err: any) {
    store = { ready: false, detail: err?.message || 'Products API unreachable.' }
  }

  return NextResponse.json({
    locationId,
    blog:
      'problem' in blog
        ? { ready: false, problem: blog.problem, fix: blog.fix }
        : {
            ready: true,
            blogId: blog.blogId,
            blogName: blog.blogName,
            author: blog.authorName,
            categories: blog.categoryNames,
          },
    store,
    // Stated plainly so nobody builds a roadmap on a capability that does not exist.
    funnelPages: {
      ready: false,
      detail:
        'Funnels and funnel pages are read-only across the whole API — /funnels/page and /funnels/funnel/list are GET only. No create endpoint exists for anyone. Pages must be hosted by us, published as a blog post, or embedded via a widget.',
    },
  })
}
