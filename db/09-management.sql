-- 飞书双主体绑定和管理资源。重复执行保留已有列、菜单编号和授权关系。
SET NAMES utf8mb4;

SET @ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'sys_user' AND column_name = 'open_id'),
  'DO 0',
  'ALTER TABLE sys_user ADD COLUMN open_id VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL UNIQUE'
);
PREPARE add_column FROM @ddl;
EXECUTE add_column;
DEALLOCATE PREPARE add_column;

SET @ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'sys_user' AND column_name = 'open_id_cs'),
  'DO 0',
  'ALTER TABLE sys_user ADD COLUMN open_id_cs VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL UNIQUE'
);
PREPARE add_column FROM @ddl;
EXECUTE add_column;
DEALLOCATE PREPARE add_column;

START TRANSACTION;

-- 只登记权限，不向已有角色自动授予管理能力。通过权限编码定位父节点，兼容自定义主键。
INSERT INTO sys_menu
  (menu_name, parent_id, order_num, path, component, menu_type, perms, is_frame, is_cache, icon)
SELECT seed.title, parent.menu_id, seed.seq, seed.route, seed.component, 'C', seed.perms, 1, 0, seed.icon
FROM (
  SELECT '在线会话' title, 9 seq, 'online' route, 'system/online/index' component,
         'system:online:list' perms, 'desktop' icon
  UNION ALL
  SELECT '通知公告', 10, 'notice', 'system/notice/index', 'system:notice:list', 'notification'
) seed
JOIN sys_menu parent ON parent.perms = 'system'
LEFT JOIN sys_menu existing ON existing.perms = seed.perms
WHERE existing.menu_id IS NULL;
SET @added = ROW_COUNT();

INSERT INTO sys_menu
  (menu_name, parent_id, order_num, path, menu_type, perms, is_frame, is_cache)
SELECT seed.title, parent.menu_id, seed.seq, '', 'F', seed.perms, 1, 0
FROM (
  SELECT '账号列表' title, 1 seq, 'system:user:query' parent_perm, 'system:user:list' perms
  UNION ALL SELECT '账号导出', 2, 'system:user:query', 'system:user:export'
  UNION ALL SELECT '角色列表', 1, 'system:role:query', 'system:role:list'
  UNION ALL SELECT '强制下线', 1, 'system:online:list', 'system:online:forceLogout'
  UNION ALL SELECT '公告详情', 1, 'system:notice:list', 'system:notice:query'
  UNION ALL SELECT '新增公告', 2, 'system:notice:list', 'system:notice:add'
  UNION ALL SELECT '编辑公告', 3, 'system:notice:list', 'system:notice:edit'
  UNION ALL SELECT '删除公告', 4, 'system:notice:list', 'system:notice:remove'
) seed
JOIN sys_menu parent ON parent.perms = seed.parent_perm
LEFT JOIN sys_menu existing ON existing.perms = seed.perms
WHERE existing.menu_id IS NULL;
SET @added = @added + ROW_COUNT();
UPDATE sys_auth_version SET revision = revision + 1 WHERE id = 1 AND @added > 0;
COMMIT;
