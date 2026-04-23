import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/** Shared: Clerk JWT `sub` (actor for authorization). */
const userId = v.string();

const sourceProvenance = v.object({
  type: v.string(),
  ref: v.optional(v.string()),
  detail: v.optional(v.string()),
  capturedAt: v.optional(v.number()),
});

export default defineSchema({
  // --- Identity & tenancy (Clerk is IdP; this is Orbit's profile + workspace rows) ---

  userProfiles: defineTable({
    userId,
    defaultWorkspaceId: v.optional(v.id("workspaces")),
    displayName: v.optional(v.string()),
    timeZone: v.optional(v.string()),
    /**
     * First-run setup: partial progress until `completedAt` is set; optional fields
     * hold choices; finishing runs workspace bootstrap and seeds starter data.
     */
    onboarding: v.optional(
      v.object({
        currentStep: v.number(),
        workspaceName: v.optional(v.string()),
        importChoice: v.optional(
          v.union(
            v.literal("skipped"),
            v.literal("csv_planned"),
            v.literal("ready"),
          ),
        ),
        calendarChoice: v.optional(
          v.union(
            v.literal("skipped"),
            v.literal("later"),
            v.literal("connected"),
          ),
        ),
        reminderStyle: v.optional(
          v.union(
            v.literal("gentle"),
            v.literal("balanced"),
            v.literal("direct"),
          ),
        ),
        /** Display name the user gave for a priority relationship to track. */
        priorityContactName: v.optional(v.string()),
        completedAt: v.optional(v.number()),
        updatedAt: v.number(),
      }),
    ),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),

  /**
   * `ownerUserId` and `updatedAt` are optional only for pre-migration documents;
   * all new inserts must set both.
   */
  workspaces: defineTable({
    ownerUserId: v.optional(userId),
    name: v.string(),
    slug: v.optional(v.string()),
    /** Personal default workspace for single-user / bootstrap flows (ADR-0001). */
    isPersonal: v.optional(v.boolean()),
    updatedAt: v.optional(v.number()),
  }).index("by_ownerUserId", ["ownerUserId"]),

  /**
   * Membership for multi-user and shared workspaces. The `owner` row matches
   * `workspaces.ownerUserId`; additional rows represent collaborators and invited members.
   *
   * Optional fields support legacy documents that used `tokenIdentifier` and omitted
   * audit timestamps; new writes should always set `userId`, `status`, `createdAt`, and `updatedAt`.
   */
  workspaceMembers: defineTable({
    workspaceId: v.id("workspaces"),
    userId: v.optional(userId),
    /**
     * Legacy Convex/Clerk identity string (`issuer|userId`). Prefer `userId` (`sub`); bootstrap migrates to `userId` when possible.
     */
    tokenIdentifier: v.optional(v.string()),
    role: v.union(
      v.literal("owner"),
      v.literal("admin"),
      v.literal("member"),
    ),
    status: v.optional(
      v.union(
        v.literal("active"),
        v.literal("invited"),
        v.literal("removed"),
      ),
    ),
    invitedByUserId: v.optional(userId),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_userId", ["userId"])
    .index("by_workspaceId_userId", ["workspaceId", "userId"]),

  // --- Core CRM ---

  companies: defineTable({
    workspaceId: v.id("workspaces"),
    name: v.string(),
    website: v.optional(v.string()),
    industry: v.optional(v.string()),
    size: v.optional(v.string()),
    address: v.optional(v.string()),
    source: v.optional(sourceProvenance),
    archivedAt: v.optional(v.number()),
    updatedAt: v.number(),
    updatedByUserId: v.optional(userId),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_workspaceId_name", ["workspaceId", "name"]),

  contacts: defineTable({
    workspaceId: v.id("workspaces"),
    displayName: v.string(),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    middleName: v.optional(v.string()),
    suffix: v.optional(v.string()),
    primaryEmail: v.optional(v.string()),
    primaryPhone: v.optional(v.string()),
    jobTitle: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    twitterHandle: v.optional(v.string()),
    companyId: v.optional(v.id("companies")),
    source: v.optional(sourceProvenance),
    status: v.optional(
      v.union(
        v.literal("active"),
        v.literal("archived"),
        v.literal("needs_follow_up"),
      ),
    ),
    archivedAt: v.optional(v.number()),
    updatedAt: v.number(),
    updatedByUserId: v.optional(userId),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_workspaceId_and_primaryEmail", [
      "workspaceId",
      "primaryEmail",
    ])
    .index("by_companyId", ["companyId"]),

  employments: defineTable({
    workspaceId: v.id("workspaces"),
    contactId: v.id("contacts"),
    companyId: v.id("companies"),
    title: v.optional(v.string()),
    startAt: v.optional(v.number()),
    endAt: v.optional(v.number()),
    isCurrent: v.boolean(),
    source: v.optional(sourceProvenance),
    updatedAt: v.number(),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_contactId", ["contactId"])
    .index("by_companyId", ["companyId"]),

  /**
   * Undirected link between two contacts (e.g. mutual connection).
   * Enforce a canonical order in app code: `aId` string-compare < `bId` to avoid dup edges.
   */
  contactConnectionEdges: defineTable({
    workspaceId: v.id("workspaces"),
    contactAId: v.id("contacts"),
    contactBId: v.id("contacts"),
    label: v.optional(v.string()),
    context: v.optional(v.string()),
    source: v.optional(sourceProvenance),
    updatedAt: v.number(),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_contactA", ["contactAId"])
    .index("by_contactB", ["contactBId"]),

  interactions: defineTable({
    workspaceId: v.id("workspaces"),
    type: v.union(
      v.literal("meeting"),
      v.literal("call"),
      v.literal("email"),
      v.literal("message"),
      v.literal("event"),
      v.literal("conference"),
      v.literal("intro"),
      v.literal("favor"),
      v.literal("shared_doc"),
      v.literal("follow_up"),
      v.literal("other"),
    ),
    title: v.string(),
    body: v.optional(v.string()),
    /** Primary instant for timeline ordering (epoch ms). */
    occurredAt: v.number(),
    endAt: v.optional(v.number()),
    /** Primary link for timeline filters and legacy single-contact flows. */
    contactId: v.optional(v.id("contacts")),
    companyId: v.optional(v.id("companies")),
    /** Channel hint for synced or manual logs (medium, tool, external id). */
    channel: v.optional(
      v.object({
        medium: v.optional(v.string()),
        label: v.optional(v.string()),
        externalRef: v.optional(v.string()),
      }),
    ),
    /** Short outcome / next step for timeline and profile context. */
    outcomeSummary: v.optional(v.string()),
    source: v.optional(sourceProvenance),
    updatedAt: v.number(),
    updatedByUserId: v.optional(userId),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_workspaceId_occurredAt", ["workspaceId", "occurredAt"])
    .index("by_contactId", ["contactId"])
    .index("by_companyId", ["companyId"]),

  /** Many-to-many: interaction ↔ contact (multi-person touchpoints). */
  interactionContacts: defineTable({
    workspaceId: v.id("workspaces"),
    interactionId: v.id("interactions"),
    contactId: v.id("contacts"),
    role: v.optional(
      v.union(
        v.literal("primary"),
        v.literal("participant"),
        v.literal("cc"),
      ),
    ),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_interactionId", ["interactionId"])
    .index("by_contactId", ["contactId"]),

  tagOnInteractions: defineTable({
    workspaceId: v.id("workspaces"),
    tagId: v.id("tags"),
    interactionId: v.id("interactions"),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_tagId", ["tagId"])
    .index("by_interactionId", ["interactionId"]),

  // --- Notes (template table extended for Orbit; existing flows use userId only) ---

  notes: defineTable({
    userId,
    title: v.string(),
    content: v.string(),
    summary: v.optional(v.string()),
    /** Freeform prose vs structured meeting capture. */
    noteKind: v.optional(
      v.union(v.literal("freeform"), v.literal("meeting")),
    ),
    /**
     * When set, the note is pinned for quick access on profiles and lists.
     */
    pinnedAt: v.optional(v.number()),
    /** Section fields for `noteKind === "meeting"` (optional partial fill). */
    meetingTemplate: v.optional(
      v.object({
        attendees: v.optional(v.string()),
        agenda: v.optional(v.string()),
        decisions: v.optional(v.string()),
        followUps: v.optional(v.string()),
      }),
    ),
    workspaceId: v.optional(v.id("workspaces")),
    contactId: v.optional(v.id("contacts")),
    companyId: v.optional(v.id("companies")),
    interactionId: v.optional(v.id("interactions")),
    source: v.optional(sourceProvenance),
    updatedAt: v.optional(v.number()),
    updatedByUserId: v.optional(userId),
  })
    .index("by_userId", ["userId"])
    .index("by_workspaceId", ["workspaceId"])
    .index("by_contactId", ["contactId"]),

  // --- Work management ---

  reminders: defineTable({
    workspaceId: v.id("workspaces"),
    title: v.string(),
    body: v.optional(v.string()),
    dueAt: v.number(),
    status: v.union(
      v.literal("draft"),
      v.literal("open"),
      v.literal("done"),
      v.literal("dismissed"),
    ),
    contactId: v.optional(v.id("contacts")),
    /** Source interaction this follow-up relates to (provenance + event triggers). */
    interactionId: v.optional(v.id("interactions")),
    /**
     * Frozen context so Today / notifications stay actionable even if the
     * linked contact or interaction row changes later.
     */
    contextSnapshot: v.optional(
      v.object({
        summary: v.optional(v.string()),
        contactDisplayName: v.optional(v.string()),
        interactionTitle: v.optional(v.string()),
        interactionOccurredAt: v.optional(v.number()),
      }),
    ),
    /**
     * When set and in the future, the reminder stays open but is hidden from
     * the Today queue until this instant (deferred surfacing).
     */
    queueVisibleAt: v.optional(v.number()),
    /**
     * When true, logging any interaction for `contactId` in this workspace
     * publishes the draft (status → open) and clears this flag.
     */
    activateWhenContactLogsInteraction: v.optional(v.boolean()),
    /**
     * If set with `contactId`, the reminder is omitted from Today until there
     * has been no interaction on that contact for at least this many whole days.
     * (Proxy for “quiet” / no-touch follow-up windows.)
     */
    resurfaceOnlyIfQuietForDays: v.optional(v.number()),
    recurrence: v.optional(
      v.object({
        frequency: v.union(
          v.literal("daily"),
          v.literal("weekly"),
          v.literal("monthly"),
        ),
        /** Every N periods (default 1). */
        interval: v.number(),
        /** Stop generating occurrences after this instant (optional). */
        untilAt: v.optional(v.number()),
      }),
    ),
    /** Last time a recurring instance was completed (series bookkeeping). */
    lastRecurrenceCompletedAt: v.optional(v.number()),
    snoozeCount: v.optional(v.number()),
    source: v.optional(sourceProvenance),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_workspaceId_dueAt", ["workspaceId", "dueAt"])
    .index("by_workspaceId_status", ["workspaceId", "status"])
    .index("by_contactId", ["contactId"]),

  tasks: defineTable({
    workspaceId: v.id("workspaces"),
    title: v.string(),
    body: v.optional(v.string()),
    status: v.union(
      v.literal("todo"),
      v.literal("in_progress"),
      v.literal("done"),
      v.literal("canceled"),
    ),
    dueAt: v.optional(v.number()),
    priority: v.optional(
      v.union(v.literal("low"), v.literal("medium"), v.literal("high")),
    ),
    contactId: v.optional(v.id("contacts")),
    companyId: v.optional(v.id("companies")),
    /** Optional link back to the note this task was promoted from. */
    originNoteId: v.optional(v.id("notes")),
    source: v.optional(sourceProvenance),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_contactId", ["contactId"])
    .index("by_companyId", ["companyId"]),

  lists: defineTable({
    workspaceId: v.id("workspaces"),
    name: v.string(),
    kind: v.union(v.literal("manual"), v.literal("smart")),
    /** Serialized filter definition for smart lists (version with product later). */
    smartFilter: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_workspaceId", ["workspaceId"]),

  listContacts: defineTable({
    workspaceId: v.id("workspaces"),
    listId: v.id("lists"),
    contactId: v.id("contacts"),
  })
    .index("by_listId", ["listId"])
    .index("by_contactId", ["contactId"])
    .index("by_workspaceId", ["workspaceId"]),

  // --- Tags & attachments ---

  tags: defineTable({
    workspaceId: v.id("workspaces"),
    name: v.string(),
    color: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_workspaceId", ["workspaceId"]),

  tagOnContacts: defineTable({
    workspaceId: v.id("workspaces"),
    tagId: v.id("tags"),
    contactId: v.id("contacts"),
  })
    .index("by_tagId", ["tagId"])
    .index("by_contactId", ["contactId"])
    .index("by_workspaceId", ["workspaceId"]),

  attachments: defineTable({
    workspaceId: v.id("workspaces"),
    storageId: v.id("_storage"),
    fileName: v.string(),
    mimeType: v.optional(v.string()),
    byteSize: v.optional(v.number()),
    subjectType: v.union(
      v.literal("contact"),
      v.literal("company"),
      v.literal("note"),
      v.literal("interaction"),
      v.literal("task"),
    ),
    subjectId: v.string(),
    uploadedByUserId: v.optional(userId),
    source: v.optional(sourceProvenance),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_subject", ["subjectType", "subjectId"]),

  // --- Introductions & notifications ---

  introductions: defineTable({
    workspaceId: v.id("workspaces"),
    requesterUserId: userId,
    fromContactId: v.id("contacts"),
    toContactId: v.id("contacts"),
    message: v.optional(v.string()),
    status: v.union(
      v.literal("draft"),
      v.literal("sent"),
      v.literal("accepted"),
      v.literal("declined"),
    ),
    updatedAt: v.number(),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_fromContactId", ["fromContactId"]),

  notifications: defineTable({
    workspaceId: v.id("workspaces"),
    recipientUserId: userId,
    kind: v.string(),
    title: v.string(),
    body: v.optional(v.string()),
    readAt: v.optional(v.number()),
    /** Shallow key/value payload; expand when notification types stabilize. */
    data: v.optional(v.record(v.string(), v.string())),
  })
    .index("by_recipient", ["recipientUserId"])
    .index("by_workspaceId", ["workspaceId"]),

  // --- Audit & integrations ---

  auditLogs: defineTable({
    workspaceId: v.id("workspaces"),
    at: v.number(),
    actorUserId: v.optional(userId),
    action: v.string(),
    targetType: v.string(),
    targetId: v.string(),
    metadata: v.optional(v.record(v.string(), v.string())),
  })
    .index("by_workspaceId_at", ["workspaceId", "at"])
    .index("by_target", ["targetType", "targetId"]),

  integrationAccounts: defineTable({
    workspaceId: v.id("workspaces"),
    provider: v.string(),
    externalAccountId: v.optional(v.string()),
    displayLabel: v.optional(v.string()),
    status: v.union(
      v.literal("active"),
      v.literal("error"),
      v.literal("paused"),
      v.literal("disconnected"),
    ),
    lastSyncedAt: v.optional(v.number()),
    cursor: v.optional(v.string()),
    errorMessage: v.optional(v.string()),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_workspace_provider", ["workspaceId", "provider"]),
});
