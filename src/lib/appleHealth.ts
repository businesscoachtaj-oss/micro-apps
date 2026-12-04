// lib/wearables/appleHealth.ts
// Apple HealthKit bridge — iOS only. Requires:
//   1. `@kingstinct/react-native-healthkit` installed (added to
//      package.json here — run `npm install`) and a custom EAS dev-client /
//      production build (HealthKit is a native module, so this cannot run
//      in Expo Go).
//   2. The HealthKit entitlement + config plugin wired in app.config.js
//      (added below).
//   3. NSHealthShareUsageDescription in Info.plist (added below).
//
// CHANGED (22 Nov 2026, Expo SDK 58 upgrade): moved to the version 16 API of
// the package (the version that supports React Native 0.88). Every call is
// type checked against the installed package through HK below, so a future
// version change that moves the API shows up as a type error.

import { Platform } from 'react-native'

type HK = typeof import('@kingstinct/react-native-healthkit')
function healthKit(): HK {
  return require('@kingstinct/react-native-healthkit') as HK
}

const READ_PERMISSIONS = [
  'HKQuantityTypeIdentifierStepCount',
  'HKQuantityTypeIdentifierHeartRate',
  'HKQuantityTypeIdentifierRestingHeartRate',
  'HKQuantityTypeIdentifierActiveEnergyBurned',
  'HKCategoryTypeIdentifierSleepAnalysis',
  'HKWorkoutTypeIdentifier',
] as const

export async function isHealthKitAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false
  try {
    return await healthKit().isHealthDataAvailableAsync()
  } catch (err) {
    console.error('HealthKit availability check failed:', err)
    return false
  }
}

export async function requestHealthKitPermissions(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false
  try {
    return await healthKit().requestAuthorization({ toRead: READ_PERMISSIONS })
  } catch (err) {
    console.error('HealthKit permission request failed:', err)
    return false
  }
}

export interface HealthKitDailySummary {
  steps: number | null
  restingHeartRate: number | null
  avgHeartRate: number | null
  activeCalories: number | null
  sleepMinutes: number | null
  workoutsCount: number | null
}

// Reads today's summary from HealthKit. Each metric is fetched
// independently (Promise.allSettled) and defaults to null on failure so one
// missing permission doesn't blank out the whole widget.
export async function readTodaySummary(): Promise<HealthKitDailySummary> {
  const empty: HealthKitDailySummary = {
    steps: null, restingHeartRate: null, avgHeartRate: null,
    activeCalories: null, sleepMinutes: null, workoutsCount: null,
  }
  if (Platform.OS !== 'ios') return empty

  try {
    const HealthKit = healthKit()
    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)
    const now = new Date()
    // limit -1 means every sample in the window
    const today = { limit: -1, filter: { date: { startDate: startOfDay, endDate: now } } }

    const [stepsSamples, restingHr, hrSamples, activeEnergySamples, sleepSamples, workouts] =
      await Promise.allSettled([
        HealthKit.queryQuantitySamples('HKQuantityTypeIdentifierStepCount', today),
        HealthKit.getMostRecentQuantitySample('HKQuantityTypeIdentifierRestingHeartRate'),
        HealthKit.queryQuantitySamples('HKQuantityTypeIdentifierHeartRate', today),
        HealthKit.queryQuantitySamples('HKQuantityTypeIdentifierActiveEnergyBurned', today),
        HealthKit.queryCategorySamples('HKCategoryTypeIdentifierSleepAnalysis', today),
        HealthKit.queryWorkoutSamples(today),
      ])

    const sum = (r: PromiseSettledResult<readonly any[]>) =>
      r.status === 'fulfilled' ? r.value.reduce((s, x) => s + (x.quantity ?? 0), 0) : null

    return {
      steps: sum(stepsSamples as any),
      restingHeartRate: restingHr.status === 'fulfilled' ? (restingHr.value?.quantity ?? null) : null,
      avgHeartRate: (() => {
        if (hrSamples.status !== 'fulfilled' || hrSamples.value.length === 0) return null
        const total = hrSamples.value.reduce((s: number, x: any) => s + (x.quantity ?? 0), 0)
        return Math.round(total / hrSamples.value.length)
      })(),
      activeCalories: sum(activeEnergySamples as any),
      sleepMinutes: (() => {
        if (sleepSamples.status !== 'fulfilled') return null
        return Math.round(
          sleepSamples.value.reduce((s: number, x: any) => s + ((new Date(x.endDate).getTime() - new Date(x.startDate).getTime()) / 60000), 0)
        )
      })(),
      workoutsCount: workouts.status === 'fulfilled' ? workouts.value.length : null,
    }
  } catch (err) {
    console.error('HealthKit readTodaySummary failed:', err)
    return empty
  }
}
