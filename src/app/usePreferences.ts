import { useState, useEffect } from 'react'
import { periods, type Period, type Sort } from '../entities/fleet/model'

export function usePreferences() {
  const [compact, collapse] = useState(localStorage.getItem('compact') === 'true')
  const [period, setPeriod] = useState<Period>(() => {
    const p = localStorage.getItem('period')
    return Object.hasOwn(periods, p || '') ? (p as Period) : '1h'
  })
  const [sort, setSort] = useState<Sort>((localStorage.getItem('sort') || 'recent') as Sort)
  useEffect(() => {
    localStorage.setItem('compact', String(compact))
    localStorage.setItem('period', period)
    localStorage.setItem('sort', sort)
  }, [compact, period, sort])
  return { compact, collapse, period, setPeriod, sort, setSort }
}
