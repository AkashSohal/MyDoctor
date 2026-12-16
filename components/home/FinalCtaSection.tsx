import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ArrowRight } from 'lucide-react'

export function FinalCtaSection() {
  return (
    <section className="border-t border-secondary-200 bg-white py-14 sm:py-18 lg:py-20">
      <div className="container">
        <div className="flex flex-col items-start justify-between gap-8 rounded-2xl bg-primary-900 px-6 py-10 sm:px-10 sm:py-12 lg:flex-row lg:items-center lg:px-14 lg:py-14">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-200">
              Get started
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Find the right specialist today
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-primary-100 sm:text-base">
              Search verified doctors by specialty, city, or name — then pick a consultation time
              that fits your schedule.
            </p>
          </div>

          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center lg:shrink-0">
            <Button
              size="lg"
              asChild
              className="h-11 bg-white px-6 font-semibold text-primary-900 hover:bg-primary-50"
            >
              <Link href="/doctors">Find a Doctor</Link>
            </Button>
            <Link
              href="/auth/register?role=doctor"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-100 underline-offset-4 transition-colors duration-150 hover:text-white hover:underline"
            >
              Register as a doctor
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
