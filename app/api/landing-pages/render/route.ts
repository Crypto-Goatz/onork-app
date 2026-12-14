import { NextRequest, NextResponse } from 'next/server'
import { getTheme } from '@/lib/landing-pages/0nmcp-bridge'
import { renderThemeToHTML } from '@/lib/landing-pages/render'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  // Signed-in only (2026-12-13): this returns HTML built from the request body.
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })
  try {
    const body = await req.json()
    const themeId = body.theme_id as string
    const content = body.content
    const domain = body.domain as string | undefined

    if (!themeId || !content) {
      return NextResponse.json({ error: 'theme_id and content required' }, { status: 400 })
    }
    const theme = getTheme(themeId)
    if (!theme) {
      return NextResponse.json({ error: `Unknown theme: ${themeId}` }, { status: 404 })
    }

    const html = renderThemeToHTML({ theme, content, domain })
    return new NextResponse(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        // A preview runs in an opaque origin: no 0ncore.com cookies, no same-site fetches.
        'Content-Security-Policy': 'sandbox allow-popups allow-popups-to-escape-sandbox',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Render error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
