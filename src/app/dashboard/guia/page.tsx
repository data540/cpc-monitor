import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { GuiaClient } from '@/components/guia/GuiaClient'

export default async function GuiaPage({ searchParams }: { searchParams: { doc?: string; a?: string } }) {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/login')
  return <GuiaClient doc={searchParams.doc} anchor={searchParams.a} />
}
