import type { Database } from "../../db";
import { ApplicationError } from "../../http";
import * as repository from "./notes.repository";
import type { NoteInput } from "./notes.repository";

type Db = Database["db"];

export function createNote(db: Db, userId: string, input: NoteInput) {
  return repository.createNote(db, userId, { title: input.title, content: input.content ?? null });
}

export { listNotes } from "./notes.repository";

export async function getNote(db: Db, userId: string, id: string) {
  const note = await repository.getNote(db, userId, id);
  if (!note) throw new ApplicationError("NOT_FOUND");
  return note;
}

export async function updateNote(db: Db, userId: string, id: string, input: Partial<NoteInput>) {
  if (input.title === undefined && input.content === undefined) throw new ApplicationError("VALIDATION_ERROR");
  const note = await repository.updateNote(db, userId, id, input, new Date());
  if (!note) throw new ApplicationError("NOT_FOUND");
  return note;
}

export async function deleteNote(db: Db, userId: string, id: string) {
  const note = await repository.deleteNote(db, userId, id);
  if (!note) throw new ApplicationError("NOT_FOUND");
}
