// GET /api/roas/clients/:id/analysis?days=7|14|30|60&accounts=id,id&refresh=1
// ROAS real (Google Ads) frente a los objetivos activos del cliente
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { loadRoasAnalysis } from '@/lib/roas/load'
import { HttpError } from '@/lib/roas/schemas'
import { jsonError, loadVisibleClient, requireRoasAuth } from '@/lib/roas/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const querySchema = z.object({
  days: z.coerce.number().pipe(z.union([z.literal(7), z.literal(14), z.literal(30), z.literal(60)])).default(30),
  accounts: z.string().optional().transform(s => (s ? s.split(',').filter(x => /^\d{10}$/.test(x)) : undefined)),
  refresh: z.string().optional(),
})

type Ctx = { params: { clientId: string } }

export async function GET(request: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const q = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()))
  if (!q.success) return jsonError('Parámetros no válidos')
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)

  try {
    return NextResponse.json(await loadRoasAnalysis(auth, client, q.data.days, q.data.accounts, q.data.refresh === '1'))
  } catch (e: any) {
    if (e instanceof HttpError) return jsonError(e.message, e.status)
    console.error('[roas/analysis]', e)
    return jsonError(e?.message ?? 'Error al analizar', 500)
  }
}
