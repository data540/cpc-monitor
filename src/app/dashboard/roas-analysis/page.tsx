import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { RoasAnalysisClient } from '@/components/dashboard/RoasAnalysisClient'

export default async function RoasAnalysisPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/login')
  return <RoasAnalysisClient />
}
