-- 授权写入与版本推进在同一个 InnoDB 事务中完成。重复运行不会重置版本。
CREATE TABLE IF NOT EXISTS sys_auth_version (
  id TINYINT NOT NULL PRIMARY KEY,
  revision BIGINT NOT NULL
) ENGINE=InnoDB;
INSERT IGNORE INTO sys_auth_version (id, revision) VALUES (1, 1);
