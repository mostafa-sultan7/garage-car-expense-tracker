import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, View } from 'react-native';

import { imageUri } from '@/services/vehicleImages';
import { useTheme } from '@/theme/ThemeProvider';

/** Shows the stored photo, or a placeholder if there is none or the file was removed. */
export function VehiclePhoto({ fileName, height = 140, radius }: { fileName: string | null; height?: number; radius?: number }) {
  const { colors, radius: r } = useTheme();
  const uri = imageUri(fileName);
  const [failed, setFailed] = React.useState(false);
  if (!uri || failed) {
    return (
      <View style={{ height, borderRadius: radius ?? r.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="car-sport" size={height * 0.4} color={colors.primary} />
      </View>
    );
  }
  return <Image source={{ uri }} onError={() => setFailed(true)} style={{ height, width: '100%', borderRadius: radius ?? r.md }} resizeMode="cover" accessibilityIgnoresInvertColors accessibilityLabel="Vehicle photo" />;
}
