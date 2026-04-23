/** Re-exports so call sites can use `insertAuditLog` or share `defaultWorkspaceIdForUser`. */
export {
  defaultWorkspaceIdForUser,
  writeAuditLog,
  writeAuditLog as insertAuditLog,
} from "../auditLog";
