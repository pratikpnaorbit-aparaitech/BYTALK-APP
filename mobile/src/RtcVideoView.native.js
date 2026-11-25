import React from 'react';
import { View } from 'react-native';
import { RTCView } from 'react-native-webrtc';

export default function RtcVideoView({ stream, muted = false, mirror = false, style, accessibleLabel }) {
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

  if (!streamUrl) return <View style={style} />;
  return (
    <RTCView
      streamURL={streamUrl}
      mirror={mirror}
      objectFit="cover"
      style={style}
      accessibilityLabel={accessibleLabel}
    />
  );
}

