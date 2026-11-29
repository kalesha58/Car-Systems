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
import { useAuth } from '@context/index';
import { useBreakpoint } from '@hooks/useBreakpoint';
import { useColors } from '@hooks/useColors';
import { resendEmailOtp } from '@services/auth.service';
import { extractAuthErrorMessage } from '@utils/authErrors';
import { lightHaptic } from '@utils/haptics';

type AuthScreenParamList = {
  [AuthRoutes.Onboarding]: undefined;
  [AuthRoutes.Login]: { prefillEmail?: string; resetDone?: boolean } | undefined;
  [AuthRoutes.Signup]: undefined;
  [AuthRoutes.OtpVerify]: { email: string };
  [AuthRoutes.ForgotPassword]: { email?: string } | undefined;
};

type OtpVerifyNavigationProp = NativeStackNavigationProp<
  AuthScreenParamList,
  typeof AuthRoutes.OtpVerify
>;

type OtpVerifyRouteProp = RouteProp<AuthScreenParamList, typeof AuthRoutes.OtpVerify>;

export function OtpVerifyScreen() {
  const colors = useColors();
  const { verifyEmail } = useAuth();
  const { isTablet, isDesktop } = useBreakpoint();
  const navigation = useNavigation<OtpVerifyNavigationProp>();
  const route = useRoute<OtpVerifyRouteProp>();
  const email = route.params?.email ?? '';
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(OTP_RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = async () => {
    if (otp.length !== OTP_LENGTH) {
      setError(`Please enter the ${OTP_LENGTH}-digit code`);
      return;
    }
    setLoading(true);
    setError('');
    setInfo('');
    try {
      // On success AuthContext sets the user and RootNavigator leaves the auth stack.
      await verifyEmail(email, otp);
      lightHaptic();
    } catch (err) {
      setError(extractAuthErrorMessage(err));
      setOtp('');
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
      const meta = await resendEmailOtp(email);
      setInfo('A new code has been sent to your email.');
      setCooldown(meta.resendAfterSeconds ?? OTP_RESEND_COOLDOWN_SECONDS);
      setOtp('');
    } catch (err) {
      setError(extractAuthErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const formContent = (
    <>
      {!(isTablet || isDesktop) && (
        <Pressable style={authScreenStyles.backBtn} onPress={() => navigation.goBack()}>
          <Feather name="arrow-left" size={24} color={colors.textPrimary} />
        </Pressable>
      )}

      <View style={authScreenStyles.titleRow}>
        <Text style={[authScreenStyles.titleText, { color: colors.textPrimary }]}>Verify </Text>
        <Text style={[authScreenStyles.titleAccent, { color: colors.primary }]}>Email</Text>
      </View>
      <Text style={[authScreenStyles.subtitle, { color: colors.textSecondary }]}>
        Enter the {OTP_LENGTH}-digit code we sent to
      </Text>
      <View style={[styles.emailPill, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather name="mail" size={15} color={colors.primary} />
        <Text
          style={[styles.emailText, { color: colors.textPrimary }]}
          numberOfLines={1}
          ellipsizeMode="middle"
        >
          {email}
        </Text>
      </View>

      {error ? <AuthMessageBox message={error} type="error" /> : null}
      {info ? <AuthMessageBox message={info} type="success" /> : null}

      <View style={styles.otpWrap}>
        <OtpInput
          value={otp}
          onChange={setOtp}
          disabled={loading}
          hasError={Boolean(error)}
          length={OTP_LENGTH}
        />
      </View>

      <Text style={[styles.hint, { color: colors.textSecondary }]}>
        The code expires in 10 minutes. Check your spam folder if you can't find it.
      </Text>

      <AuthPrimaryButton
        label="Verify & Continue"
        loading={loading}
        onPress={handleVerify}
      />

      <Pressable
        style={authScreenStyles.footerLink}
        onPress={handleResend}
        disabled={cooldown > 0 || resending}
      >
        <Text style={[authScreenStyles.footerText, { color: colors.textSecondary }]}>
          Didn't get the code?{' '}
          <Text
            style={[
              authScreenStyles.footerAccent,
              { color: cooldown > 0 || resending ? colors.textSecondary : colors.primary },
            ]}
          >
            {resending ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend'}
          </Text>
        </Text>
      </Pressable>
    </>
  );

  if (isTablet || isDesktop) {
    return (
      <View style={[authScreenStyles.container, { backgroundColor: colors.background }]}>
        <ScreenStatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <TabletAuthLayout>{formContent}</TabletAuthLayout>
      </View>
    );
  }

  return (
    <View style={[authScreenStyles.container, { backgroundColor: colors.background }]}>
      <ScreenStatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <AuthHeaderDecoration />
      <AuthFooterDecoration />

      <SafeAreaView style={[authScreenStyles.safe, Platform.OS === 'web' && { paddingTop: 67 }]}>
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
    marginTop: 28,
    marginBottom: 12,
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
});
