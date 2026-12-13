import * as React from 'react'
import { requireAdmin } from '@/lib/admin/auth'
import { HospitalForm } from '@/components/admin/hospitals/HospitalForm'
import { PageHeader } from '@/components/admin/PageHeader'
import { Card, CardContent } from '@/components/ui/card'

export const dynamic = 'force-dynamic'

export default async function NewHospitalPage() {
  const { supabase } = await requireAdmin()
  const { data: specialties } = await supabase.from('specialties').select('id, name').order('name')

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add hospital" description="Register a new hospital or clinic on MyDoctor." />
      <Card>
        <CardContent className="pt-6">
          <HospitalForm specialties={(specialties ?? []) as any[]} />
        </CardContent>
      </Card>
    </div>
  )
}
