SET NAMES utf8mb4;

INSERT INTO
  sys_application (app_code, app_name, app_type, redirect_url, status, is_internal, created_at)
VALUES
  ('iam', 'IAM', 'WEB', '/system/user', 1, 1, NOW());

INSERT INTO
  sys_menu (menu_id, menu_name, parent_id, order_num, path, component, menu_type, perms, is_frame, is_cache, icon)
VALUES
  (1, '系统管理', 0, 1, 'system', '', 'M', 'system', 1, 0, 'setting'),
  (2, '账号管理', 1, 1, 'user', 'system/user/index', 'C', 'system:user:query', 1, 0, 'user'),
  (3, '角色管理', 1, 2, 'role', 'system/role/index', 'C', 'system:role:query', 1, 0, 'team'),
  (4, '菜单管理', 1, 3, 'menu', 'system/menu/index', 'C', 'system:menu:query', 1, 0, 'menu'),
  (5, '应用管理', 1, 4, 'app', 'system/app/index', 'C', 'system:app:query', 1, 0, 'appstore');

INSERT INTO
  sys_role_menu
SELECT
  1,
  menu_id
FROM
  sys_menu;
