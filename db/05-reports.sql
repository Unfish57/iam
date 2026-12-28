-- 本地示例。应用入口与读取、导出权限分开授权。
SET NAMES utf8mb4;

START TRANSACTION;

INSERT INTO
  sys_application (app_code, app_name, app_type, redirect_url, status, is_internal, description, created_at)
VALUES
  ('demo', '销售报表', 'WEB', '/demo/', 1, 1, 'IAM 接入示例 · 查看月度数据与导出 CSV', NOW());

INSERT INTO
  sys_menu (menu_name, parent_id, order_num, path, menu_type, perms, is_frame, is_cache)
VALUES
  ('销售报表', 0, 2, 'demo', 'M', 'demo', 1, 0);

SET
  @root = LAST_INSERT_ID();

INSERT INTO
  sys_menu (menu_name, parent_id, order_num, path, menu_type, perms, is_frame, is_cache)
VALUES
  ('查看报表', @root, 1, '', 'F', 'demo:report:read', 1, 0);

SET
  @view = LAST_INSERT_ID();

INSERT INTO
  sys_menu (menu_name, parent_id, order_num, path, menu_type, perms, is_frame, is_cache)
VALUES
  ('导出报表', @root, 2, '', 'F', 'demo:report:export', 1, 0);

SET
  @export_id = LAST_INSERT_ID();

INSERT INTO
  sys_role (role_name, role_key, role_sort, data_scope, create_time)
VALUES
  ('报表读者', 'report_reader', 3, '5', NOW());

SET
  @reader = LAST_INSERT_ID();

INSERT INTO
  sys_role_menu (role_id, menu_id)
VALUES
  (@reader, @root),
  (@reader, @view),
  (1, @root),
  (1, @view),
  (1, @export_id);

INSERT INTO
  sys_user (dept_id, user_name, nick_name, password, phonenumber, create_time)
VALUES
  (1, 'reader', '报表读者', '$2a$10$kPpjjlZuBpEGn1tDs95fiu27uNMX5PsftftMs9ujWzxBaDZ5kskBO', '10000000001', NOW());

SET
  @uid = LAST_INSERT_ID();

INSERT INTO
  sys_user_role (user_id, role_id)
VALUES
  (@uid, @reader);

INSERT INTO
  sys_user_post (user_id, post_id)
SELECT
  @uid,
  post_id
FROM
  sys_post
WHERE
  post_code = 'staff';

COMMIT;
