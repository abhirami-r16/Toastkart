
import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';

let initializePromise = null;

export const isAndroidApp = () => {
  return Capacitor.getPlatform() === 'android';
};

export const isIOSApp = () => {
  return Capacitor.getPlatform() === 'ios';
};

export const isNativeApp = () => {
  return isAndroidApp() || isIOSApp();
};

export const nativeGoogleSignIn = async () => {
  const platform = Capacitor.getPlatform();

  if (platform !== 'android' && platform !== 'ios') {
    throw new Error(
      'Native Google Sign-In is only available on Android and iOS.'
    );
  }

  const webClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const iosClientId = import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID;

  if (!webClientId) {
    throw new Error('Google Web Client ID is missing.');
  }

  const googleConfig = {
    webClientId,
    mode: 'online',
  };

  // Android configuration
  if (platform === 'android') {
    googleConfig.skipAuthOnlyAuthorizationAfterSignIn = true;
  }

  // iOS configuration
  if (platform === 'ios') {
    if (!iosClientId) {
      throw new Error('Google iOS Client ID is missing.');
    }

    googleConfig.iOSClientId = iosClientId;
    googleConfig.iOSServerClientId = webClientId;
  }

  // Initialize Google Sign-In only once
  if (!initializePromise) {
    initializePromise = SocialLogin.initialize({
      google: googleConfig,
    }).catch((error) => {
      initializePromise = null;
      throw error;
    });
  }

  await initializePromise;

  // Start native Google Sign-In
  const response = await SocialLogin.login({
    provider: 'google',
    options: {},
  });

  const idToken = response?.result?.idToken;

  if (!idToken) {
    throw new Error('Google ID token was not received.');
  }

  return {
    idToken,
    profile: response.result.profile,
  };
};
