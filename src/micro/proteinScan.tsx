// src/micro/proteinScan.tsx: Protein's barcode scanner.
// ADDED (12 Dec 2026, Taj: "Also no barcode scanner?"). Point the camera at the barcode on a packet and the
// food comes up with its protein, ready to pick how much you had (Nutrition's scanner, with Nutrition's
// Open Food Facts maths in src/lib/offFood.ts). You can always type the number under the barcode instead.
// The camera is only inside Protein builds made after this date (app.config.js). An older build has no
// camera, so it opens on the type-the-number box and scanning arrives with the next store build.
import { requireOptionalNativeModule } from 'expo-modules-core'
import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { lookupBarcode, type OffFood } from '../lib/offFood'
import { Back, C, Icon, Screen, T, Tali, lift } from './shared'

export const HAS_CAMERA = Platform.OS !== 'web' && !!requireOptionalNativeModule('ExpoCamera')
const TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128']

function CameraPane({ onCode, onNoCamera }: { onCode: (code: string) => void; onNoCamera: () => void }) {
  // Only loaded in builds that carry the camera.
  const { CameraView, useCameraPermissions } = require('expo-camera') as typeof import('expo-camera')
  const [permission, request] = useCameraPermissions()
  const done = useRef(false)
  useEffect(() => { if (permission && !permission.granted && permission.canAskAgain) void request() }, [permission?.granted])
  if (!permission) return <View style={{ height: 300, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C} /></View>
  if (!permission.granted) {
    return (
      <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, gap: 10, ...lift.card }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>The camera is off for Protein</Text>
        <Text style={{ fontSize: 13.5, color: T.muted, lineHeight: 19 }}>{permission.canAskAgain ? 'Allow the camera to scan barcodes.' : "Turn the camera on for Protein in your phone's settings, or type the number under the barcode below."}</Text>
        {permission.canAskAgain ? (
          <TouchableOpacity onPress={() => void request()} activeOpacity={0.85} accessibilityRole="button" style={{ backgroundColor: C, borderRadius: 12, paddingVertical: 13, alignItems: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>Allow the camera</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    )
  }
  return (
    <View style={{ height: 300, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000' }}>
      <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: TYPES as any }} onMountError={onNoCamera}
        onBarcodeScanned={({ data }: { data: string }) => { if (done.current || !data) return; done.current = true; onCode(String(data)); setTimeout(() => { done.current = false }, 2500) }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 30, right: 30, top: 90, height: 120, borderWidth: 3, borderColor: '#fff', borderRadius: 14 }} />
      <Text style={{ position: 'absolute', bottom: 14, left: 0, right: 0, textAlign: 'center', color: '#fff', fontSize: 13, fontWeight: '700' }}>Line the barcode up in the box</Text>
    </View>
  )
}

export function ScanBarcode({ onFood, onManual }: { onFood: (f: OffFood) => void; onManual: () => void }) {
  const [camera, setCamera] = useState(HAS_CAMERA)
  const [code, setCode] = useState('')
  const [state, setState] = useState<'idle' | 'looking' | 'none' | 'error'>('idle')
  const [last, setLast] = useState('')

  const look = async (raw: string) => {
    const c = raw.replace(/\D/g, '')
    if (c.length < 6 || state === 'looking') return
    setLast(c); setState('looking')
    try {
      const f = await lookupBarcode(c)
      if (f) { setState('idle'); onFood(f) } else setState('none')
    } catch { setState('error') }
  }

  return (
    <Screen>
      <Back title={camera ? 'Scan a barcode' : 'Find by barcode'} />
      {camera ? <CameraPane onCode={look} onNoCamera={() => setCamera(false)} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: T.card, borderRadius: 16, padding: 14, ...lift.card }}>
          <Tali pose="point" h={64} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>Type the barcode number</Text>
            <Text style={{ fontSize: 13, color: T.muted, lineHeight: 18, marginTop: 2 }}>It is the row of numbers under the barcode on the packet.</Text>
          </View>
        </View>
      )}

      {state === 'looking' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center', paddingVertical: 6 }}>
          <ActivityIndicator color={C} /><Text style={{ fontSize: 14, fontWeight: '700', color: T.ink }}>Looking up {last}</Text>
        </View>
      ) : null}
      {state === 'none' ? (
        <View style={{ backgroundColor: T.card, borderRadius: 14, padding: 14, gap: 8, ...lift.card }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: T.ink }}>That one isn't in the list yet</Text>
          <Text style={{ fontSize: 13, color: T.muted, lineHeight: 18 }}>No food was found for {last}. Search for it by name, or add it yourself from the label.</Text>
          <TouchableOpacity onPress={onManual} accessibilityRole="button"><Text style={{ fontSize: 14, fontWeight: '800', color: C }}>Add it from the label</Text></TouchableOpacity>
        </View>
      ) : null}
      {state === 'error' ? <Text style={{ fontSize: 13.5, color: '#B91C1C', textAlign: 'center' }}>Could not look that up just now. Check your connection and try again.</Text> : null}

      <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 1, color: T.muted }}>{camera ? 'OR TYPE THE NUMBER' : 'BARCODE NUMBER'}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={code} onChangeText={setCode} placeholder="e.g. 9300650044867" placeholderTextColor={T.muted} keyboardType="number-pad" returnKeyType="search" autoFocus={!camera}
          onSubmitEditing={() => look(code)} accessibilityLabel="Barcode number"
          style={{ flex: 1, minWidth: 0, backgroundColor: T.card, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 10, paddingHorizontal: 12, height: 46, fontSize: 16, color: T.ink }} />
        <TouchableOpacity onPress={() => look(code)} disabled={code.replace(/\D/g, '').length < 6} activeOpacity={0.85} accessibilityRole="button"
          style={{ backgroundColor: C, borderRadius: 10, paddingHorizontal: 18, justifyContent: 'center', opacity: code.replace(/\D/g, '').length < 6 ? 0.5 : 1 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>Look up</Text>
        </TouchableOpacity>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="Info" size={13} colour={T.muted} />
        <Text style={{ flex: 1, fontSize: 12, color: T.muted, lineHeight: 17 }}>Packaged food details come from Open Food Facts, a free food list anyone can add to. Check them against the label.</Text>
      </View>
    </Screen>
  )
}
