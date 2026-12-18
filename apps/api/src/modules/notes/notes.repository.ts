import { and, desc, eq } from "drizzle-orm";
import type { Database } from "../../db";
import { notes } from "../../db/notes.schema";

type Db = Database["db"];
export type NoteInput = Pick<typeof notes.$inferInsert, "title" | "content">;
const fields = {
  id: notes.id, title: notes.title, content: notes.content,
  createdAt: notes.createdAt, updatedAt: notes.updatedAt,
};

export async function createNote(db: Db, userId: string, input: NoteInput) {
  const [note] = await db.insert(notes).values({ userId, title: input.title, content: input.content }).returning(fields);
  return note!;
}

export function listNotes(db: Db, userId: string, limit: number, offset: number) {
  return db.select(fields).from(notes).where(eq(notes.userId, userId))
    .orderBy(desc(notes.createdAt), desc(notes.id)).limit(limit).offset(offset);
}

export async function getNote(db: Db, userId: string, id: string) {
  const [note] = await db.select(fields).from(notes).where(and(eq(notes.id, id), eq(notes.userId, userId))).limit(1);
  return note;
}

export async function updateNote(db: Db, userId: string, id: string, input: Partial<NoteInput>, updatedAt: Date) {
  const [note] = await db.update(notes).set({ title: input.title, content: input.content, updatedAt })
    .where(and(eq(notes.id, id), eq(notes.userId, userId))).returning(fields);
  return note;
}

export async function deleteNote(db: Db, userId: string, id: string) {
  const [note] = await db.delete(notes).where(and(eq(notes.id, id), eq(notes.userId, userId))).returning({ id: notes.id });
  return note;
}
