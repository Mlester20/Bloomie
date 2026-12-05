import { View, type ViewProps } from 'react-native';

export function Card({ className = '', ...props }: ViewProps) {
  return <View className={`rounded-3xl bg-surface p-4 ${className}`} {...props} />;
}
