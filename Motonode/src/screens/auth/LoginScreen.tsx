import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Feather from 'react-native-vector-icons/Feather';

import {
  AuthFooterDecoration,
  AuthGuestButton,
  AuthHeaderDecoration,
  AuthLabeledInput,
  AuthLogo,
  AuthMessageBox,
  AuthPrimaryButton,
  TabletAuthLayout,
  authScreenStyles,
} from '@components/auth';
import { ScreenStatusBar } from '@components/common';
import { AuthRoutes } from '@constants/routes';
import { useAuth } from '@context/index';
import { useBreakpoint } from '@hooks/useBreakpoint';
import { useColors } from '@hooks/useColors';
import { EmailVerificationRequiredError } from '@services/auth.service';
import { extractAuthErrorMessage } from '@utils/authErrors';
import { lightHaptic } from '@utils/haptics';

type AuthScreenParamList = {
  [AuthRoutes.Onboarding]: undefined;
  [AuthRoutes.Login]:
    | { prefillEmail?: string; resetDone?: boolean }
    | undefined;
  [AuthRoutes.Signup]: undefined;
  [AuthRoutes.OtpVerify]: { email: string };
  [AuthRoutes.ForgotPassword]: { email?: string } | undefined;
};

type LoginNavigationProp = NativeStackNavigationProp<
  AuthScreenParamList,
  typeof AuthRoutes.Login
>;

type LoginRouteProp = RouteProp<AuthScreenParamList, typeof AuthRoutes.Login>;

export function LoginScreen() {
  const colors = useColors();
  const { login, loginAsGuest } = useAuth();
  const { isTablet, isDesktop } = useBreakpoint();
  const navigation = useNavigation<LoginNavigationProp>();
  const route = useRoute<LoginRouteProp>();
  const [email, setEmail] = useState(route.params?.prefillEmail ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (route.params?.prefillEmail) {
      setEmail(route.params.prefillEmail);
      setSuccess(
        route.params.resetDone
          ? 'Password updated. Sign in with your new password.'
          : 'Account created. Sign in to continue.',
      );
    }
  }, [route.params?.prefillEmail]);

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await login(email, password);
      lightHaptic();
    } catch (err) {
      if (err instanceof EmailVerificationRequiredError) {
        navigation.navigate(AuthRoutes.OtpVerify, { email: err.email });
        return;
      }
      setError(extractAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setGuestLoading(true);
    setError('');
    setSuccess('');
    try {
      await loginAsGuest();
      lightHaptic();
    } catch (err) {
      setError(extractAuthErrorMessage(err));
    } finally {
      setGuestLoading(false);
    }
  };

  /** The form content — shared between mobile and tablet layouts. */
  const formContent = (
    <>
      {/* Title */}
      <View style={authScreenStyles.titleRow}>
        <Text
          style={[authScreenStyles.titleText, { color: colors.textPrimary }]}
        >
          Welcome{' '}
        </Text>
        <Text style={[authScreenStyles.titleAccent, { color: colors.primary }]}>
          Back!
        </Text>
      </View>
      <Text
        style={[authScreenStyles.subtitle, { color: colors.textSecondary }]}
      >
        Login to continue to your account
      </Text>

      {success ? <AuthMessageBox message={success} type="success" /> : null}
      {error ? <AuthMessageBox message={error} type="error" /> : null}

      <AuthLabeledInput
        label="Email or Phone Number"
        icon="mail"
        placeholder="Enter email or phone number"
        value={email}
        onChangeText={setEmail}
        // Email or mobile number — the default keyboard has both letters and digits.
        keyboardType="default"
        autoCapitalize="none"
      />

      <AuthLabeledInput
        label="Password"
        icon="lock"
        placeholder="Enter your password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        rightElement={
          <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={8}>
            <Feather
              name={showPassword ? 'eye-off' : 'eye'}
              size={18}
              color="#9CA3AF"
            />
          </Pressable>
        }
      />

      <Pressable
        style={{ alignSelf: 'flex-end', marginBottom: 18, marginTop: -4 }}
        onPress={() =>
          navigation.navigate(AuthRoutes.ForgotPassword, {
            // Password reset works by email, so only prefill when an email was typed.
            email: email.includes('@') ? email.trim().toLowerCase() : undefined,
          })
        }
        hitSlop={8}
      >
        <Text
          style={{
            fontSize: 13,
            fontFamily: 'Inter_600SemiBold',
            color: colors.primary,
          }}
        >
          Forgot Password?
        </Text>
      </Pressable>

      <AuthPrimaryButton
        label="Sign In"
        loading={loading}
        onPress={handleLogin}
      />
      <AuthGuestButton
        loading={guestLoading}
        disabled={loading}
        onPress={handleGuest}
      />

      <Pressable
        style={authScreenStyles.footerLink}
        onPress={() => navigation.navigate(AuthRoutes.Signup)}
      >
        <Text
          style={[authScreenStyles.footerText, { color: colors.textSecondary }]}
        >
          Don't have an account?{' '}
          <Text
            style={[authScreenStyles.footerAccent, { color: colors.primary }]}
          >
            Sign Up
          </Text>
        </Text>
      </Pressable>
    </>
  );

  // ── Tablet / Desktop: split-screen layout ─────────────────────────────────
  if (isTablet || isDesktop) {
    return (
      <View
        style={[
          authScreenStyles.container,
          { backgroundColor: colors.background },
        ]}
      >
        <ScreenStatusBar
          barStyle="dark-content"
          backgroundColor={colors.background}
        />
        <TabletAuthLayout>{formContent}</TabletAuthLayout>
      </View>
    );
  }

  // ── Phone: existing single-column layout ──────────────────────────────────
  return (
    <View
      style={[
        authScreenStyles.container,
        { backgroundColor: colors.background },
      ]}
    >
      <ScreenStatusBar
        barStyle="dark-content"
        backgroundColor={colors.background}
      />
      <AuthHeaderDecoration />
      <AuthFooterDecoration />

      <SafeAreaView
        style={[
          authScreenStyles.safe,
          Platform.OS === 'web' && { paddingTop: 67 },
        ]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={authScreenStyles.flex}
        >
          <ScrollView
            contentContainerStyle={authScreenStyles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <AuthLogo />
            {formContent}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _styles = StyleSheet.create({});
