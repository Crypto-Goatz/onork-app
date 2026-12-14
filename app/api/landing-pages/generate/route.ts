import { NextRequest, NextResponse } from 'next/server'
import { generateContent, KLayer } from '@/lib/landing-pages/0nmcp-bridge'
import { renderThemeToHTML } from '@/lib/landing-pages/render'
import { getTheme } from '@/lib/landing-pages/0nmcp-bridge'
import { createClient } from '@/lib/supabase/server'
import { limitByUser } from '@/lib/security/guards'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  // Signed-in only, 30 generations a day per person (2026-12-13): every call spends the house AI key.
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })
  const limited = await limitByUser(user.id, 'landing-pages/generate', 30, 86400)
  if (limited) return limited
  try {
    const body = await req.json()
    const themeId = body.theme_id as string
    const k = (body.k_layer || {}) as KLayer
    const includeHtml = body.include_html !== false

    if (!themeId) {
      return NextResponse.json({ error: 'theme_id required' }, { status: 400 })
    }
    const theme = getTheme(themeId)
    if (!theme) {
      return NextResponse.json({ error: `Unknown theme: ${themeId}` }, { status: 404 })
    }

    const generated = await generateContent(themeId, k)

    let html: string | null = null
    if (includeHtml) {
      html = renderThemeToHTML({ theme, content: generated.content })
    }

    return NextResponse.json({
      ok: true,
      generated,
      html,
      theme: { id: theme.id, name: theme.name, primary_color: theme.primary_color },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Generation error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
