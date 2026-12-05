/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // Bloomi is light only. 'class' also avoids NativeWind's web error under the default 'media' mode.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#E16F8B',
        surface: '#FDF2F5',
        blush: '#FADCE4',
        background: '#FFFDFD',
        crimson: '#C93B5B',
        sage: '#52A675',
        ink: '#2B2326',
        mauve: '#7A6A70',
      },
      // Each weight is its own font family. Use these classes instead of font-medium, font-bold, etc.
      fontFamily: {
        inter: ['Inter_400Regular'],
        'inter-medium': ['Inter_500Medium'],
        'inter-semibold': ['Inter_600SemiBold'],
        'inter-bold': ['Inter_700Bold'],
      },
    },
  },
  plugins: [],
};
