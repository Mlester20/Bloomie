// Artwork from the design files.
import { Image, View } from 'react-native';

// The file is 440x120 with an empty margin around the drawing. Shown at a third of its size, so
// the drawing is 110 wide as in the design; the negative margins line it up with the content.
export function Logo() {
  return (
    <Image
      accessible
      accessibilityRole="image"
      accessibilityLabel="Bloomi"
      source={require('../../assets/images/logo.png')}
      style={{ width: 147, height: 40, marginLeft: -18, marginVertical: -5 }}
    />
  );
}

// Blank space at the size of the flower in the design, which has no file yet. No substitute art.
export function Flower() {
  return <View style={{ width: 70, height: 117 }} />;
}
