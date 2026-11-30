import { CORE_VERSION } from '@smartpos/core';
import { StyleSheet, Text, View } from 'react-native';
import { tokens } from '@/ui/theme/tokens';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>smartpos</Text>
      <Text style={styles.subtitle}>core {CORE_VERSION}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.md,
    backgroundColor: tokens.color.background,
  },
  title: { fontSize: tokens.font.title, fontWeight: '700', color: tokens.color.text },
  subtitle: { fontSize: tokens.font.body, color: tokens.color.muted },
});
