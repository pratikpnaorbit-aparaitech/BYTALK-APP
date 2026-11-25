import React from 'react';
import { View, Text } from 'react-native';
import { RTCView } from 'react-native-webrtc';

export default function CallVideo({ stream, label, style, mirror = false }) {
  let streamUrl = null;
  try {
    if (stream && typeof stream.toURL === 'function') {
      streamUrl = stream.toURL();
    } else if (stream?.id) {
      streamUrl = stream.id;
    }
  } catch (err) {
    streamUrl = null;
  }

  if (!streamUrl) {
    return (
      <View style={[style, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F172A' }]}>
        <Text style={{ color: '#94A3B8', fontSize: 13, fontWeight: '600' }}>{label || 'Camera Loading…'}</Text>
      </View>
    );
  }

  return (
    <RTCView
      streamURL={streamUrl}
      mirror={mirror}
      objectFit="cover"
      style={style}
    />
  );
}
