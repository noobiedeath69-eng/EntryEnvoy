import { pgTable, text, serial, jsonb, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const botConfig = pgTable("bot_config", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id").notNull().unique(),
  resultsChannelId: text("results_channel_id"),
  defaultRoleId: text("default_role_id"),
  defaultRoleName: text("default_role_name"),
  monitoringEnabled: boolean("monitoring_enabled").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const enlistments = pgTable("enlistments", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id").notNull(),
  userId: text("user_id").notNull(),
  username: text("username").notNull(),
  codename: text("codename").notNull(),
  division: text("division").notNull(),
  roleId: text("role_id"),
  enlistedAt: timestamp("enlisted_at").defaultNow().notNull(),
});

export const enlistmentSessions = pgTable("enlistment_sessions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  guildId: text("guild_id").notNull(),
  sessionType: text("session_type").notNull().default("enlistment"),
  phase: text("phase").notNull().default("confirm"),
  codename: text("codename"),
  division: text("division"),
  authorizedBy: text("authorized_by"),
  authorizedByUsername: text("authorized_by_username"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const loreDocs = pgTable("lore_docs", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const whitelist = pgTable("whitelist", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id").notNull(),
  targetId: text("target_id").notNull(),
  targetType: text("target_type").notNull(),
  addedAt: timestamp("added_at").defaultNow().notNull(),
});

export const botMemory = pgTable("bot_memory", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id").notNull(),
  userId: text("user_id"),
  category: text("category").notNull(),
  content: text("content").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const messageActivity = pgTable("message_activity", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id").notNull(),
  userId: text("user_id").notNull(),
  username: text("username").notNull(),
  channelId: text("channel_id").notNull(),
  channelName: text("channel_name"),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const botResponseConfigs = pgTable("bot_response_configs", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  label: text("label"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const terminalChats = pgTable("terminal_chats", {
  id: serial("id").primaryKey(),
  title: text("title").notNull().default("New Chat"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const terminalMessages = pgTable("terminal_messages", {
  id: serial("id").primaryKey(),
  chatId: integer("chat_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  attachmentUrl: text("attachment_url"),
  attachmentType: text("attachment_type"),
  attachmentName: text("attachment_name"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const classRoleMappings = pgTable("class_role_mappings", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id").notNull(),
  optionName: text("option_name").notNull(),
  roleId: text("role_id").notNull(),
  roleName: text("role_name"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const loginLogs = pgTable("login_logs", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  ip: text("ip").notNull(),
  userAgent: text("user_agent"),
  success: boolean("success").notNull(),
  role: text("role"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertBotConfigSchema = createInsertSchema(botConfig).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEnlistmentSchema = createInsertSchema(enlistments).omit({ id: true, enlistedAt: true });
export const insertLoreDocSchema = createInsertSchema(loreDocs).omit({ id: true, createdAt: true });

export type BotConfig = typeof botConfig.$inferSelect;
export type Enlistment = typeof enlistments.$inferSelect;
export type EnlistmentSession = typeof enlistmentSessions.$inferSelect;
export type LoreDoc = typeof loreDocs.$inferSelect;
export type Whitelist = typeof whitelist.$inferSelect;
export type BotMemory = typeof botMemory.$inferSelect;
export type MessageActivity = typeof messageActivity.$inferSelect;
export type BotResponseConfig = typeof botResponseConfigs.$inferSelect;
export type TerminalChat = typeof terminalChats.$inferSelect;
export type TerminalMessage = typeof terminalMessages.$inferSelect;
export type LoginLog = typeof loginLogs.$inferSelect;
export type ClassRoleMapping = typeof classRoleMappings.$inferSelect;
