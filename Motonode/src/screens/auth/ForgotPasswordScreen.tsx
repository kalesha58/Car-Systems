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
  AuthHeaderDecoration,
  AuthLabeledInput,
  AuthLogo,
  AuthMessageBox,
  AuthPrimaryButton,
  TabletAuthLayout,
  authScreenStyles,
} from '@components/auth';
import { ScreenStatusBar } from '@components/common';
import { OtpInput } from '@components/verification';
import { OTP_LENGTH, OTP_RESEND_COOLDOWN_SECONDS } from '@config/otpConfig';
import { AuthRoutes } from '@constants/routes';
import { useBreakpoint } from '@hooks/useBreakpoint';
import { useColors } from '@hooks/useColors';
import { requestPasswordReset, resetPassword } from '@services/auth.service';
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

type ForgotPasswordNavigationProp = NativeStackNavigationProp<
  AuthScreenParamList,
  typeof AuthRoutes.ForgotPassword
>;

type ForgotPasswordRouteProp = RouteProp<
  AuthScreenParamList,
  typeof AuthRoutes.ForgotPassword
>;

const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordScreen() {
  const colors = useColors();
  const { isTablet, isDesktop } = useBreakpoint();
  const navigation = useNavigation<ForgotPasswordNavigationProp>();
  const route = useRoute<ForgotPasswordRouteProp>();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async () => {
    await requestPasswordReset(email);
    setCooldown(OTP_RESEND_COOLDOWN_SECONDS);
  };

  const handleSendCode = async () => {
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address');
      return;
    }
    setLoading(true);
    setError('');
    setInfo('');
    try {
      await sendCode();
      lightHaptic();
      setStep('reset');
    } catch (err) {
      setError(extractAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) {
      return;
    }
    setResending(true);
    setError('');
    setInfo('');
    try {
      await sendCode();
      setCode('');
      setInfo('A new code has been sent to your email.');
    } catch (err) {
      setError(extractAuthErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const handleReset = async () => {
    if (code.length !== OTP_LENGTH) {
      setError(`Please enter the ${OTP_LENGTH}-digit code`);
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    setError('');
    setInfo('');
    try {
      await resetPassword(email, code, password);
      lightHaptic();
      navigation.navigate(AuthRoutes.Login, {
        prefillEmail: email.trim().toLowerCase(),
        resetDone: true,
      });
    } catch (err) {
      setError(extractAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step === 'reset') {
      setStep('email');
      setError('');
      setInfo('');
      return;
    }
    navigation.goBack();
  };

  const passwordToggle = (
    <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={8}>
      <Feather
        name={showPassword ? 'eye-off' : 'eye'}
        size={18}
        color="#9CA3AF"
      />
    </Pressable>
  );

  const formContent = (
    <>
      {!(isTablet || isDesktop) || step === 'reset' ? (
        <Pressable style={authScreenStyles.backBtn} onPress={handleBack}>
          <Feather name="arrow-left" size={24} color={colors.textPrimary} />
        </Pressable>
      ) : null}

      <View style={authScreenStyles.titleRow}>
        <Text
          style={[authScreenStyles.titleText, { color: colors.textPrimary }]}
        >
          {step === 'email' ? 'Forgot ' : 'Reset '}
        </Text>
        <Text style={[authScreenStyles.titleAccent, { color: colors.primary }]}>
          Password
        </Text>
      </View>

      {step === 'email' ? (
        <Text
          style={[authScreenStyles.subtitle, { color: colors.textSecondary }]}
        >
          Enter the email linked to your account and we'll send you a{' '}
          {OTP_LENGTH}-digit reset code.
        </Text>
      ) : (
        <>
          <Text
            style={[authScreenStyles.subtitle, { color: colors.textSecondary }]}
          >
            Enter the code we sent to
          </Text>
          <View
            style={[
              styles.emailPill,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Feather name="mail" size={15} color={colors.primary} />
            <Text
              style={[styles.emailText, { color: colors.textPrimary }]}
              numberOfLines={1}
              ellipsizeMode="middle"
            >
              {email.trim().toLowerCase()}
            </Text>
          </View>
        </>
      )}

      {error ? <AuthMessageBox message={error} type="error" /> : null}
      {info ? <AuthMessageBox message={info} type="success" /> : null}

      {step === 'email' ? (
        <>
          <View style={styles.spacer} />
          <AuthLabeledInput
            label="Email Address"
            icon="mail"
            placeholder="Enter your email address"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />
          <AuthPrimaryButton
            label="Send Reset Code"
            loading={loading}
            onPress={handleSendCode}
          />
        </>
      ) : (
        <>
          <View style={styles.otpWrap}>
            <OtpInput
              value={code}
              onChange={setCode}
              disabled={loading}
              hasError={Boolean(error) && code.length !== OTP_LENGTH}
              length={OTP_LENGTH}
            />
          </View>

          <AuthLabeledInput
            label="New Password"
            icon="lock"
            placeholder={`Min ${MIN_PASSWORD_LENGTH} characters`}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            rightElement={passwordToggle}
          />
          <AuthLabeledInput
            label="Confirm Password"
            icon="lock"
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showPassword}
          />

          <AuthPrimaryButton
            label="Update Password"
            loading={loading}
            onPress={handleReset}
          />

          <Pressable
            style={authScreenStyles.footerLink}
            onPress={handleResend}
            disabled={cooldown > 0 || resending}
          >
            <Text
              style={[
                authScreenStyles.footerText,
                { color: colors.textSecondary },
              ]}
            >
              Didn't get the code?{' '}
              <Text
                style={[
                  authScreenStyles.footerAccent,
                  {
                    color:
                      cooldown > 0 || resending
                        ? colors.textSecondary
                        : colors.primary,
                  },
                ]}
              >
                {resending
                  ? 'Sending…'
                  : cooldown > 0
                  ? `Resend in ${cooldown}s`
                  : 'Resend'}
              </Text>
            </Text>
          </Pressable>
        </>
      )}

      {step === 'email' ? (
        <Pressable
          style={authScreenStyles.footerLink}
          onPress={() => navigation.navigate(AuthRoutes.Login)}
        >
          <Text
            style={[
              authScreenStyles.footerText,
              { color: colors.textSecondary },
            ]}
          >
            Remember your password?{' '}
            <Text
              style={[authScreenStyles.footerAccent, { color: colors.primary }]}
            >
              Sign In
            </Text>
          </Text>
        </Pressable>
      ) : null}
    </>
  );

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
          Platform.OS === 'web' && styles.webTopInset,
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

const styles = StyleSheet.create({
  webTopInset: {
    paddingTop: 67,
  },
  spacer: {
    height: 20,
  },
  emailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    maxWidth: '100%',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  emailText: {
    flexShrink: 1,
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  otpWrap: {
    alignSelf: 'stretch',
    marginTop: 24,
    marginBottom: 20,
  },
});
