'use client'

/**
 * Compact adaptive-practice summary panel (Prompt 25).
 *
 * Surfaces the engine's recommendation — weak topics, target difficulty,
 * spaced revisions due — inside the existing CS Prep dashboards so smart
 * practice is discoverable without leaving the study flow. Self-contained:
 * fetches its own data and degrades to nothing on error, so embedding it
 * can never break the host dashboard.
 */

import * as React from 'react'
import { Brain, CalendarClock, Sparkles, TrendingUp } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAppStore } from '@/lib/store'
import { api } from '@/lib/api'
import type { AdaptiveInsightsResponse } from '@/lib/cbt/types'

export function AdaptiveInsightsPanel() {
  const navigate = useAppStore((state) => state.navigate)
  const [insights, setInsights] = React.useState<AdaptiveInsightsResponse | null>(null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    api
      .adaptiveInsights()
      .then((data) => {
        if (!cancelled) setInsights(data)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (failed) return null

  if (!insights) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Brain className="h-4 w-4 text-primary" />
            Smart practice
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-8 w-1/2" />
        </CardContent>
      </Card>
    )
  }

  const recommendation = insights.recommendation
  const dueCount = insights.summary.revisionsDue

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Brain className="h-4 w-4 text-primary" />
          Smart practice
          <Badge variant="secondary" className="ml-auto font-normal">
            AI-assisted
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {recommendation.coldStart
            ? 'Start an adaptive session and the engine will profile your weak topics from your very first answers.'
            : recommendation.rationale}
        </p>

        {recommendation.topics.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {recommendation.topics.slice(0, 3).map((topic) => (
              <Badge
                key={topic.topicKey}
                variant="outline"
                className="max-w-full truncate font-normal"
              >
                {topic.topicName}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5" />
            starts at {recommendation.targetDifficulty}
          </span>
          <span className="flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5" />
            ~{recommendation.estimatedMin} min
          </span>
          <span className="flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5" />
            {dueCount === 0
              ? 'nothing due'
              : `${dueCount} topic${dueCount === 1 ? '' : 's'} due for revision`}
          </span>
        </div>

        <Button
          size="sm"
          className="w-full"
          onClick={() => navigate('adaptive-practice')}
        >
          <Brain className="mr-1.5 h-4 w-4" />
          Open smart practice
        </Button>

        <p className="text-[11px] leading-snug text-muted-foreground">
          Practice is formative only — it never changes official exam scoring
          or results. AI-assisted explanations are always labelled and can be
          flagged for human review.
        </p>
      </CardContent>
    </Card>
  )
}
