/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auditLog from "../auditLog.js";
import type * as contacts from "../contacts.js";
import type * as dedupe from "../dedupe.js";
import type * as interactions from "../interactions.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_dedupeScoring from "../lib/dedupeScoring.js";
import type * as lib_observability from "../lib/observability.js";
import type * as lib_workspaceAccess from "../lib/workspaceAccess.js";
import type * as notes from "../notes.js";
import type * as onboarding from "../onboarding.js";
import type * as openai from "../openai.js";
import type * as reminders from "../reminders.js";
import type * as seed_development from "../seed/development.js";
import type * as tasks from "../tasks.js";
import type * as utils from "../utils.js";
import type * as workspaceBootstrap from "../workspaceBootstrap.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auditLog: typeof auditLog;
  contacts: typeof contacts;
  dedupe: typeof dedupe;
  interactions: typeof interactions;
  "lib/audit": typeof lib_audit;
  "lib/dedupeScoring": typeof lib_dedupeScoring;
  "lib/observability": typeof lib_observability;
  "lib/workspaceAccess": typeof lib_workspaceAccess;
  notes: typeof notes;
  onboarding: typeof onboarding;
  openai: typeof openai;
  reminders: typeof reminders;
  "seed/development": typeof seed_development;
  tasks: typeof tasks;
  utils: typeof utils;
  workspaceBootstrap: typeof workspaceBootstrap;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
