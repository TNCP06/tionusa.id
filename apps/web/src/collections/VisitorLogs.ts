import type { CollectionConfig } from "payload";
import { isAdmin } from "../access";

// One row per visitor/bot session (deduped per subnet/bot per hour by /api/visit,
// with repeat hits and visitedPaths aggregated in-place on that session row).
// Created only via the local API in /api/visit — REST create is closed so nobody
// can forge visits.
export const VisitorLogs: CollectionConfig = {
  slug: "visitor-logs",
  admin: {
    useAsTitle: "path",
    defaultColumns: [
      "createdAt",
      "isBot",
      "botName",
      "host",
      "path",
      "hits",
      "source",
      "device",
      "country",
    ],
    components: {
      beforeList: ["@/components/admin/VisitorSummaryPanel#VisitorSummaryPanel"],
    },
  },
  access: {
    create: () => false,
    read: isAdmin,
    update: () => false,
    delete: isAdmin,
  },
  fields: [
    { name: "path", type: "text", required: true },
    { name: "host", type: "select", options: ["site", "blog"], defaultValue: "site" },
    { name: "isBot", type: "checkbox", defaultValue: false, index: true },
    { name: "botName", type: "text" },
    {
      name: "device",
      type: "select",
      options: ["desktop", "mobile", "tablet", "bot", "unknown"],
    },
    { name: "source", type: "text" },
    { name: "hits", type: "number", defaultValue: 1, min: 1 },
    { name: "visitedPaths", type: "json" },
    { name: "country", type: "text" },
    { name: "ip", type: "text" },
    { name: "userAgent", type: "text" },
    { name: "referer", type: "text" },
  ],
};
