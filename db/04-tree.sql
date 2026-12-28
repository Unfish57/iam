-- Mapper 新建根节点会省略 parent_id，树查询统一使用 0 代表根。
UPDATE sys_menu
SET
  parent_id = 0
WHERE
  parent_id IS NULL;

UPDATE sys_dept
SET
  parent_id = 0
WHERE
  parent_id IS NULL;

ALTER TABLE sys_menu
MODIFY parent_id BIGINT NOT NULL DEFAULT 0;

ALTER TABLE sys_dept
MODIFY parent_id BIGINT NOT NULL DEFAULT 0;
