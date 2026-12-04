// lib/wearables/healthConnect.ts
// Android Health Connect bridge — Android only. Health Connect is Google's
// on-device health store; Samsung Health, Fitbit, Garmin, Pixel Watch and
// most Android wearables write into it, so reading it covers them all.
//
// Requires `react-native-health-connect` (package.json) and a custom EAS
// build (native module, so no Expo Go). Config plugin + permissions are in
// app.config.js. NOTE: written against the library's documented API but not
// yet run on a real Android device — verify on a dev/preview build.

import { Platform } from 'react-native'
import { DeviceDailySummary } from './types'

// Only the Health Connect types Google Play approved for this app. The other
// types were removed from the manifest after the Oct 2026 Play review.
const READ_TYPES = [
  'ExerciseSession',
] as const
const wants = (t: string) => (READ_TYPES as readonly string[]).includes(t)


// SleepStageType values from Health Connect: 2 sleeping, 4 light, 5 deep, 6 REM.
const ASLEEP_STAGES = [2, 4, 5, 6]

export type HealthConnectStatus = 'available' | 'needs_install' | 'unsupported'

export async function getHealthConnectStatus(): Promise<HealthConnectStatus> {
  if (Platform.OS !== 'android') return 'unsupported'
  try {
    const HC = require('react-native-health-connect')
    const status = await HC.getSdkStatus()
    if (status === HC.SdkAvailabilityStatus.SDK_AVAILABLE) return 'available'
    if (status === HC.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needs_install'
    return 'unsupported'
  } catch (err) {
    console.error('Health Connect status check failed:', err)
    return 'unsupported'
  }
}

export async function requestHealthConnectPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return false
  try {
    const HC = require('react-native-health-connect')
    await HC.initialize()
    const granted: { recordType: string }[] = await HC.requestPermission(
      READ_TYPES.map((recordType) => ({ accessType: 'read', recordType }))
    )
        return granted.some((g) => wants(g.recordType))
  } catch (err) {
    console.error('Health Connect permission request failed:', err)
    return false
  }
}

export async function openHealthConnectInstall(): Promise<void> {
  try {
    const HC = require('react-native-health-connect')
    await HC.openHealthConnectDataManagement?.()
  } catch {
    // Falls through: the caller shows a message with the Play Store hint.
  }
}

// Reads today's summary. Each metric is fetched independently so one
// missing permission doesn't blank the widget. Steps and calories use
// Health Connect's own aggregation, which removes duplicates when a phone
// and a watch both record the same walk.
export async function readTodaySummary(): Promise<DeviceDailySummary> {
  const empty: DeviceDailySummary = {
    steps: null, resting_heart_rate: null, avg_heart_rate: null,
    active_calories: null, sleep_minutes: null, workouts_count: null,
  }
  if (Platform.OS !== 'android') return empty

  try {
    const HC = require('react-native-health-connect')
    await HC.initialize()

    const now = new Date()
    const startOfDay = new Date(now)
    startOfDay.setHours(0, 0, 0, 0)
    // Last night's sleep usually started yesterday evening.
    const sleepWindowStart = new Date(startOfDay.getTime() - 6 * 3600 * 1000)
    const restingWindowStart = new Date(startOfDay.getTime() - 2 * 24 * 3600 * 1000)
    const between = (from: Date, to: Date) => ({
      operator: 'between',
      startTime: from.toISOString(),
      endTime: to.toISOString(),
    })
    const today = between(startOfDay, now)

    const [steps, calories, heartRate, resting, sleep, exercise] = await Promise.allSettled([
      wants('Steps') ? HC.aggregateRecord({ recordType: 'Steps', timeRangeFilter: today }) : Promise.reject(new Error('not requested')),
      wants('ActiveCaloriesBurned') ? HC.aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter: today }) : Promise.reject(new Error('not requested')),
      wants('HeartRate') ? HC.aggregateRecord({ recordType: 'HeartRate', timeRangeFilter: today }) : Promise.reject(new Error('not requested')),
      wants('RestingHeartRate') ? HC.readRecords('RestingHeartRate', { timeRangeFilter: between(restingWindowStart, now) }) : Promise.reject(new Error('not requested')),
      wants('SleepSession') ? HC.readRecords('SleepSession', { timeRangeFilter: between(sleepWindowStart, now) }) : Promise.reject(new Error('not requested')),
      wants('ExerciseSession') ? HC.readRecords('ExerciseSession', { timeRangeFilter: today }) : Promise.reject(new Error('not requested')),
    ])

    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)

    let sleepMinutes: number | null = null
    if (sleep.status === 'fulfilled') {
      // Only sessions that ended today count as "last night".
      const sessions = (sleep.value?.records ?? []).filter(
        (r: any) => new Date(r.endTime).getTime() >= startOfDay.getTime()
      )
      if (sessions.length > 0) {
        let ms = 0
        for (const s of sessions) {
          if (Array.isArray(s.stages) && s.stages.length > 0) {
            for (const st of s.stages) {
              if (ASLEEP_STAGES.includes(st.stage)) {
                ms += new Date(st.endTime).getTime() - new Date(st.startTime).getTime()
              }
            }
          } else {
            ms += new Date(s.endTime).getTime() - new Date(s.startTime).getTime()
          }
        }
        sleepMinutes = Math.round(ms / 60000)
      }
    }

    let restingHr: number | null = null
    if (resting.status === 'fulfilled') {
      const recs = resting.value?.records ?? []
      restingHr = num(recs.length > 0 ? recs[recs.length - 1]?.beatsPerMinute : null)
    }

    return {
      steps: steps.status === 'fulfilled' ? num(steps.value?.COUNT_TOTAL) : null,
      resting_heart_rate: restingHr,
      avg_heart_rate: heartRate.status === 'fulfilled' ? num(heartRate.value?.BPM_AVG) : null,
      active_calories: calories.status === 'fulfilled'
        ? num(calories.value?.ACTIVE_CALORIES_TOTAL?.inKilocalories)
        : null,
      sleep_minutes: sleepMinutes,
      workouts_count: exercise.status === 'fulfilled' ? (exercise.value?.records ?? []).length : null,
    }
  } catch (err) {
    console.error('Health Connect readTodaySummary failed:', err)
    return empty
  }
}
