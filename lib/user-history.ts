import { openDB } from "idb"

export interface UserHistoryItem {
  id?: string;
  userId: string;
  type: 'command' | 'query' | 'conversation' | 'file_upload';
  content: string;
  metadata?: {
    duration?: number;
    success?: boolean;
    error?: string;
    fileType?: string;
    responseLength?: number;
  };
  timestamp: Date;
  createdAt?: Date;
}


export const defaults = {
  bio: "", updates: true, marketing: false, analytics: false, history: true, language: "en-US"
}
export type Preferences = typeof defaults

function database(uid: string) {
  if (!uid) throw new Error("Sign in required")
  return openDB("voice-assistant:" + uid, 1, {
    upgrade(db) {
      db.createObjectStore("history", { keyPath: "id" }).createIndex("timestamp", "timestamp")
      db.createObjectStore("sessions", { keyPath: "id" })
      db.createObjectStore("settings")
    }
  })
}

async function withDatabase<T>(uid: string, work: (db: Awaited<ReturnType<typeof database>>) => Promise<T>) {
  const db = await database(uid)
  try {
    return await work(db)
  } finally {
    db.close()
  }
}

export const userHistoryService = {
  getSettings(uid: string): Promise<Preferences> {
    return withDatabase(uid, async db => ({ ...defaults, ...await db.get("settings", "preferences") }))
  },
  saveSettings(uid: string, settings: Preferences) {
    return withDatabase(uid, db => db.put("settings", settings, "preferences"))
  },
  async addHistoryItem(item: Omit<UserHistoryItem, "id">) {
    return withDatabase(item.userId, async db => {
      const tx = db.transaction(["history", "settings"], "readwrite")
      const settings = await tx.objectStore("settings").get("preferences")
      if (settings?.history === false) return
      const id = crypto.randomUUID()
      await tx.objectStore("history").add({ ...item, id, createdAt: new Date() })
      await tx.done
      return id
    })
  },
  getUserHistory(uid: string, limit = 50, type?: UserHistoryItem["type"]) {
    return withDatabase(uid, async db => {
      const items: UserHistoryItem[] = []
      let cursor = await db.transaction("history").store.index("timestamp").openCursor(null, "prev")
      while (cursor && items.length < limit) {
        if (!type || cursor.value.type === type) items.push(cursor.value)
        cursor = await cursor.continue()
      }
      return items
    })
  },
  async getHistoryStats(uid: string) {
    const items = await this.getUserHistory(uid, Infinity)
    const count = (type: UserHistoryItem["type"]) => items.filter(item => item.type === type).length
    return {
      totalItems: items.length, commandCount: count("command"), queryCount: count("query"),
      conversationCount: count("conversation"), fileUploadCount: count("file_upload"),
      lastActivity: items[0]?.timestamp
    }
  },
  deleteHistoryItem(uid: string, id: string) {
    return withDatabase(uid, db => db.delete("history", id))
  },
  clearUserHistory(uid: string) {
    return withDatabase(uid, db => db.clear("history"))
  },
  async startSession(uid: string) {
    const id = crypto.randomUUID()
    await withDatabase(uid, db => db.add("sessions", { id, startTime: new Date() }))
    return id
  },
  endSession(uid: string, id: string) {
    return withDatabase(uid, async db => {
      const tx = db.transaction("sessions", "readwrite")
      const session = await tx.store.get(id)
      if (session) await tx.store.put({ ...session, endTime: new Date() })
      await tx.done
    })
  }
}
