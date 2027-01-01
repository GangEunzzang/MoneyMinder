export {
  accountInUse,
  appleSignInAvailable,
  connectAccount,
  continueWithoutLogin,
  leaveSocialAccount,
  signInWith,
  signOutAccount,
  stayGuest,
  adoptAccountRecords,
} from './application/live';
export type { Connection, PendingSession, SignInResult } from './application/session';
export type { Provider } from './port/AuthGateway';
export { LoginHero } from './ui/LoginHero';
export { ProviderArea } from './ui/ProviderArea';
export {
  type LoginOption,
  loginOptionsFor,
  PROVIDER_NAME,
  type ProviderLayout,
} from './ui/providerBrand';
export { AccountRow } from './ui/AccountRow';
export { conflictCopy, guestChoice, noticeFor, signedInFlash } from './ui/loginCopy';
export { useLoginOptions } from './ui/useLoginOptions';
