/**
 * طبقة المصادقة — المرحلة الثانية.
 *
 * ⚠️ ملفات هذه الطبقة للخادم فقط. لا تستوردها في مكوّنات العميل.
 */

export type { AuthResult } from "./session";
export {
  isAuthAvailable,
  getCurrentUser,
  getCurrentProfile,
  getViewerContext,
  signInWithPassword,
  signUpWithPassword,
  requestPasswordReset,
  updatePassword,
  signOut,
} from "./session";
