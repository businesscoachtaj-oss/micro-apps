// lib/wearables/types.ts
// Shared types for the wearable integrations feature (Apple Health / Fitbit /
// WHOOP). Only one provider can be connected at a time, per account, shared
// across Totality and Totality Nutrition (same Supabase auth user in both
// apps) — wearable_connections uses user_id as its primary key, so
// connecting a new provider overwrites the previous connection rather than
// adding a second row.

export type WearableProvider = 'apple_health' | 'health_connect' | 'fitbit' | 'whoop'

export interface WearableConnection {
  user_id: string
  provider: WearableProvider
  status: 'active' | 'revoked'
  connected_at: string
  external_user_id: string | null
}

export interface WearableMetrics {
  provider: WearableProvider
  metric_date: string
  steps: number | null
  resting_heart_rate: number | null
  avg_heart_rate: number | null
  active_calories: number | null
  sleep_minutes: number | null
  workouts_count: number | null
  synced_at: string
}

export const PROVIDER_LABEL: Record<WearableProvider, string> = {
  apple_health: 'Apple Health',
  health_connect: 'Health Connect',
  fitbit: 'Fitbit',
  whoop: 'WHOOP',
}

// What an on-device read (Apple Health / Health Connect) returns for today.
export interface DeviceDailySummary {
  steps: number | null
  resting_heart_rate: number | null
  avg_heart_rate: number | null
  active_calories: number | null
  sleep_minutes: number | null
  workouts_count: number | null
}
