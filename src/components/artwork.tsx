// Blank space at the size of the logo and flower in the design. No substitute artwork:
// replace these with the real files when they are supplied.
import { View } from 'react-native';

export function Logo() {
  return <View accessible accessibilityLabel="Bloomi" style={{ width: 110, height: 30 }} />;
}

export function Flower() {
  return <View style={{ width: 70, height: 117 }} />;
}
