// Validación de entradas de las rutas /api/roas/*
import { z } from 'zod'
import { customerIdSchema } from '@/lib/validators'

export const accountInputSchema = z.object({
  customerId: customerIdSchema,
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2,3}$/, 'País: código de 2-3 letras'),
  market: z.enum(['ES', 'EU', 'AM']),
})

export const clientNameSchema = z.string().trim().min(2, 'Nombre demasiado corto').max(80)

export const settingsSchema = z.object({
  brandKeywords: z.array(z.string().trim().min(1).max(40)).max(20),
  demandGenKeywords: z.array(z.string().trim().min(1).max(40)).max(20),
  genericKeywords: z.array(z.string().trim().min(1).max(40)).max(20),
  excludeKeywords: z.array(z.string().trim().min(1).max(40)).max(20),
  americasCountries: z.array(z.string().trim().toUpperCase().regex(/^[A-Z]{2,3}$/)).max(80),
  greenAt: z.number().min(0.5).max(2),
  amberAt: z.number().min(0.3).max(2),
  minSpendShare: z.number().min(0).max(0.5),
  minConversions: z.number().int().min(0).max(1000),
  bingSheet: z.string().trim().max(400),
  metaTable: z.string().trim().max(300).regex(/^$|^[a-z0-9-]+\.\w+\.[\w-]+$/i, 'Tabla de Meta: proyecto.dataset.tabla'),
}).partial()

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
