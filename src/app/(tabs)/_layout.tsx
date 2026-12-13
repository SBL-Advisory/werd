import { Tabs } from 'expo-router';

// Placeholder shell. Milestone 1 replaces the titles with translated strings,
// adds the tab icons and applies the design tokens.
export default function TabLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="prayer" options={{ title: 'Prayer' }} />
      <Tabs.Screen name="azkar" options={{ title: 'Azkar' }} />
      <Tabs.Screen name="qibla" options={{ title: 'Qibla' }} />
    </Tabs>
  );
}
