import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { useColors } from '@hooks/useColors';

const STEPS = [
  { key: 1, label: 'Vehicle Info', icon: 'truck' },
  { key: 2, label: 'Documents', icon: 'file-text' },
  { key: 3, label: 'Review', icon: 'check-square' },
  { key: 4, label: 'Complete', icon: 'award' },
] as const;

interface AddVehicleStepperProps {
  currentStep: number;
}

export function AddVehicleStepper({ currentStep }: AddVehicleStepperProps) {
  const colors = useColors();

  return (
    <View style={styles.container}>
      <View style={styles.progressTrack}>
        {STEPS.map((step, index) => {
          const stepNumber = index + 1;
          const isCompleted = stepNumber < currentStep;
          const isActive = stepNumber === currentStep;

          return (
            <View
              key={step.key}
              style={[
                styles.progressSegment,
                {
                  backgroundColor: isCompleted
                    ? colors.success
                    : isActive
                      ? colors.primary
                      : 'rgba(255, 255, 255, 0.16)',
                },
              ]}
            />
          );
        })}
      </View>

      <View style={styles.tray}>
        {STEPS.map((step, index) => {
          const stepNumber = index + 1;
          const isCompleted = stepNumber < currentStep;
          const isActive = stepNumber === currentStep;

          return (
            <View
              key={step.key}
              style={[
                styles.stepTile,
                isActive && { backgroundColor: colors.primary },
                isCompleted && styles.completedTile,
              ]}
            >
              <View
                style={[
                  styles.iconBadge,
                  isActive && styles.activeIconBadge,
                  isCompleted && styles.completedIconBadge,
                ]}
              >
                {isCompleted ? (
                  <Feather name="check" size={12} color="#4ADE80" />
                ) : (
                  <Feather
                    name={step.icon}
                    size={12}
                    color={isActive ? colors.primaryForeground : 'rgba(255, 255, 255, 0.55)'}
                  />
                )}
              </View>
              <Text
                style={[
                  styles.label,
                  isActive && styles.activeLabel,
                  {
                    color: isActive
                      ? colors.primaryForeground
                      : isCompleted
                        ? 'rgba(255, 255, 255, 0.92)'
                        : 'rgba(255, 255, 255, 0.5)',
                  },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {step.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 4,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 8,
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 2,
  },
  progressSegment: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  tray: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  stepTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 10,
    gap: 4,
  },
  completedTile: {
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
  },
  iconBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeIconBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  completedIconBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
  },
  label: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
    textAlign: 'center',
  },
  activeLabel: {
    fontFamily: 'Inter_600SemiBold',
  },
});
