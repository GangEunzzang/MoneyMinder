export {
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
export { ProviderArea } from './ui/ProviderArea';
export {
  isServerProvider,
  LOGIN_OPTIONS,
  type LoginOption,
  PROVIDER_NAME,
  type ProviderLayout,
} from './ui/providerBrand';
export { AccountRow } from './ui/AccountRow';
export { conflictCopy, guestChoice, NOT_READY, noticeFor, signedInFlash } from './ui/loginCopy';
