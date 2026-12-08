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
export { type LoginOption, PROVIDER_NAME, type ProviderLayout } from './ui/providerBrand';
export { AccountRow } from './ui/AccountRow';
export { conflictCopy, guestChoice, LINKED_FLASH, noticeFor } from './ui/loginCopy';
