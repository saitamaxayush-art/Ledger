/**
 * The one place the app gets its data from. Pages use hooks (src/hooks), hooks use this.
 * VITE_USE_MOCK=true in .env uses the in-browser mock. Set it to false to use the real backend.
 */
import type { Api } from './contract'
import { httpApi } from './http'
import { mockApi, mockControls } from './mock'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

export const api: Api = USE_MOCK ? mockApi : httpApi

/** Only available in mock mode: reset the demo data, or make the next call fail. */
export const demo = USE_MOCK ? mockControls : null

export * from './types'
export { ApiError, errorMessage, isApiError } from './errors'
export { token } from './storage'
