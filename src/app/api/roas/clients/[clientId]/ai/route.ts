// POST /api/roas/clients/:id/ai { days, accounts?, model? }
// Análisis experto (IA) sobre el análisis de ROAS calculado en el servidor (no se fía de datos del navegador)
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { describeOpenAIError } from '@/lib/audit/analyze'
import { modelSchema } from '@/lib/ai/models'
import { analyzeRoas, buildRoasPayload } from '@/lib/roas/ai'
import { loadRoasAnalysis } from '@/lib/roas/load'
import { runRoasRules } from '@/lib/roas/rules'
import { HttpError } from '@/lib/roas/schemas'
import { jsonError, loadVisibleClient, requireRoasAuth } from '@/lib/roas/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 300 // Fluid compute (plan Hobby: máx. 300 s)

const bodySchema = z.object({
  days: z.union([z.literal(7), z.literal(14), z.literal(30), z.literal(60)]).default(30),
  accounts: z.array(z.string().regex(/^\d{10}$/)).max(200).optional(),
  model: modelSchema,
})

type Ctx = { params: { clientId: string } }

export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const b = bodySchema.safeParse(await request.json().catch(() => null))
  if (!b.success) return jsonError('Datos no válidos')
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)

  try {
    const analysis = await loadRoasAnalysis(auth, client, b.data.days, b.data.accounts, false)
    const alerts = runRoasRules(analysis)
    const { analysis: ai, model, usage } = await analyzeRoas(buildRoasPayload(client.name, analysis, alerts), b.data.model)
    return NextResponse.json({ analysis: ai, model, usage, alerts })
  } catch (e: any) {
    if (e instanceof HttpError) return jsonError(e.message, e.status)
    console.error('[roas/ai]', e)
    return jsonError(describeOpenAIError(e), 502)
  }
}
