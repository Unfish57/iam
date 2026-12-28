-- 升级前检查自定义角色。跨应用的旧角色需要按应用拆分并重新分配。
ALTER TABLE sys_role ADD COLUMN app_code VARCHAR(255) NOT NULL DEFAULT 'iam',
  ADD INDEX idx_role_app (app_code);
UPDATE sys_role SET app_code='demo' WHERE role_key='report_reader';
UPDATE sys_role SET app_code='wms' WHERE role_key='warehouse_operator';
