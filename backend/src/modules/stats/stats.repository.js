import { REGISTRATION_STATUS_SQL as STATUS } from '../../common/registrationStatus.js';
import { query } from '../../db/pool.js';

const run = (client, text, params) => (client ?? { query }).query(text, params);

/** Gộp trong một câu lệnh để các con số cùng một thời điểm. HOLD quá hạn tính là EXPIRED (BR-09). */
export const overview = async (client) =>
  (await run(client, `SELECT
       count(*) FILTER (WHERE t.status = 'HOLD') AS hold,
       count(*) FILTER (WHERE t.status = 'CONFIRMED') AS confirmed,
       count(*) FILTER (WHERE t.status = 'CANCELLED') AS cancelled,
       count(*) FILTER (WHERE t.status = 'EXPIRED') AS expired,
       count(*) AS total,
       (SELECT count(*) FROM classes c JOIN v_class_seats s ON s.class_id = c.id
         WHERE c.status = 'OPEN' AND s.available_seats <= 0) AS full_classes,
       (SELECT count(*) FROM conversations WHERE status = 'HANDED_OFF') AS handed_off
     FROM (SELECT ${STATUS} AS status FROM registrations r) t`)).rows[0];
