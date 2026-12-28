-- 本地演示库执行一次。IAM 保留为管理端的内部身份域。
SET NAMES utf8mb4;
START TRANSACTION;

INSERT INTO sys_application
  (app_code, app_name, app_type, redirect_url, status, is_internal, icon, description, created_at)
VALUES
  ('wms', 'WMS 仓储管理', 'WEB', '/wms/', 1, 1, '/icons/warehouse.svg',
   '查看库存水位，体验拣货与出库复核的分级授权', NOW());

UPDATE sys_application
SET icon = '/icons/sales.svg', description = '查看季度销售趋势，体验报表查询与导出权限'
WHERE app_code = 'demo' AND redirect_url = '/demo/' AND (icon IS NULL OR icon = '');

INSERT INTO sys_menu (menu_name, parent_id, order_num, path, menu_type, perms, is_frame, is_cache)
VALUES ('WMS 仓储管理', 0, 3, 'wms', 'M', 'wms', 1, 0);
SET @root = LAST_INSERT_ID();

INSERT INTO sys_menu (menu_name, parent_id, order_num, path, menu_type, perms, is_frame, is_cache)
VALUES
  ('查询库存', @root, 1, '', 'F', 'wms:stock:read', 1, 0),
  ('执行拣货', @root, 2, '', 'F', 'wms:outbound:pick', 1, 0),
  ('复核出库', @root, 3, '', 'F', 'wms:outbound:approve', 1, 0);

INSERT INTO sys_role (role_name, role_key, role_sort, data_scope, create_time)
VALUES ('仓库操作员', 'warehouse_operator', 4, '5', NOW());
SET @operator = LAST_INSERT_ID();

INSERT INTO sys_role_menu (role_id, menu_id)
SELECT @operator, menu_id FROM sys_menu
WHERE menu_id = @root OR (parent_id = @root AND perms IN ('wms:stock:read', 'wms:outbound:pick'));

INSERT INTO sys_role_menu (role_id, menu_id)
SELECT 1, menu_id FROM sys_menu WHERE menu_id = @root OR parent_id = @root;

INSERT INTO sys_user (dept_id, user_name, nick_name, password, phonenumber, create_time)
VALUES (1, 'warehouse', '仓库操作员', '$2a$10$MqDujBqQJj1q0KWgSRkVpOh1bsT5uj0MnUZacI9xApWjFl.f2mQAi', '10000000002', NOW());
SET @uid = LAST_INSERT_ID();

INSERT INTO sys_user_role (user_id, role_id) VALUES (@uid, @operator);
INSERT INTO sys_user_post (user_id, post_id)
SELECT @uid, post_id FROM sys_post WHERE post_code = 'staff';
COMMIT;
