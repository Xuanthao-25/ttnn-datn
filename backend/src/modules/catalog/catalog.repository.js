import { query } from '../../db/pool.js';

const run = (client, text, params) => (client ?? { query }).query(text, params);

// ---------- languages ----------
export const listLanguages = async () =>
  (await query('SELECT id, code, name FROM languages ORDER BY name, id')).rows;

export const findLanguage = async (id, client) =>
  (await run(client, 'SELECT id, code, name FROM languages WHERE id = $1', [id])).rows[0] ?? null;

export const lockLanguage = async (id, client) =>
  (await run(client, 'SELECT id, code, name FROM languages WHERE id = $1 FOR UPDATE', [id])).rows[0] ?? null;

export const insertLanguage = async ({ code, name }, client) =>
  (await run(client, 'INSERT INTO languages (code, name) VALUES ($1, $2) RETURNING id, code, name', [code, name])).rows[0];

export const updateLanguage = async (id, { code, name }, client) =>
  (await run(client, 'UPDATE languages SET code = $2, name = $3 WHERE id = $1 RETURNING id, code, name', [id, code, name])).rows[0];

// ---------- programs ----------
const PROGRAM_COLS = 'id, language_id, name, type';

export const listPrograms = async (languageId) =>
  (await query(`SELECT ${PROGRAM_COLS} FROM programs WHERE ($1::int IS NULL OR language_id = $1) ORDER BY language_id, name, id`,
    [languageId ?? null])).rows;

export const lockProgram = async (id, client) =>
  (await run(client, `SELECT ${PROGRAM_COLS} FROM programs WHERE id = $1 FOR UPDATE`, [id])).rows[0] ?? null;

export const insertProgram = async ({ languageId, name, type }, client) =>
  (await run(client, `INSERT INTO programs (language_id, name, type) VALUES ($1, $2, $3) RETURNING ${PROGRAM_COLS}`,
    [languageId, name, type])).rows[0];

export const updateProgram = async (id, { languageId, name, type }, client) =>
  (await run(client, `UPDATE programs SET language_id = $2, name = $3, type = $4 WHERE id = $1 RETURNING ${PROGRAM_COLS}`,
    [id, languageId, name, type])).rows[0];

export const countCoursesOfProgram = async (id, client) =>
  (await run(client, 'SELECT count(*) AS n FROM courses WHERE program_id = $1', [id])).rows[0].n;

// ---------- levels ----------
const LEVEL_COLS = 'id, language_id, code, name, rank_order';

export const listLevels = async (languageId) =>
  (await query(`SELECT ${LEVEL_COLS} FROM levels WHERE ($1::int IS NULL OR language_id = $1) ORDER BY language_id, rank_order, id`,
    [languageId ?? null])).rows;

export const lockLevel = async (id, client) =>
  (await run(client, `SELECT ${LEVEL_COLS} FROM levels WHERE id = $1 FOR UPDATE`, [id])).rows[0] ?? null;

export const insertLevel = async ({ languageId, code, name, rankOrder }, client) =>
  (await run(client, `INSERT INTO levels (language_id, code, name, rank_order) VALUES ($1, $2, $3, $4) RETURNING ${LEVEL_COLS}`,
    [languageId, code, name, rankOrder])).rows[0];

export const updateLevel = async (id, { languageId, code, name, rankOrder }, client) =>
  (await run(client, `UPDATE levels SET language_id = $2, code = $3, name = $4, rank_order = $5 WHERE id = $1 RETURNING ${LEVEL_COLS}`,
    [id, languageId, code, name, rankOrder])).rows[0];

export const countCoursesOfLevel = async (id, client) =>
  (await run(client, 'SELECT count(*) AS n FROM courses WHERE level_id = $1', [id])).rows[0].n;
