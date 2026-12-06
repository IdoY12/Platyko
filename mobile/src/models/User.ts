import type { AuthProviderName } from "@project/api-contract";
import type { Language } from "@project/locales";

export default interface User {
    id: string
    email: string
    username: string
    avatarUrl: string | null
    notificationsEnabled: boolean
    hasPassword: boolean
    authProvider: AuthProviderName | null
    githubLogin: string | null
    /** The UI language stored on the account. */
    language: Language
}
