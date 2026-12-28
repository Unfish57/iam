SET NAMES utf8mb4;

CREATE TABLE sys_application (
  `app_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `app_code` VARCHAR(255) NOT NULL UNIQUE,
  `app_name` VARCHAR(255),
  `app_type` VARCHAR(255),
  `redirect_url` VARCHAR(255),
  `status` CHAR(1) DEFAULT '0',
  `is_internal` BIGINT,
  `icon` VARCHAR(255),
  `description` TEXT,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME,
  `created_by` VARCHAR(255),
  `updated_by` VARCHAR(255)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_config (
  `config_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `config_name` VARCHAR(255),
  `config_key` VARCHAR(255) NOT NULL UNIQUE,
  `config_value` TEXT,
  `config_type` VARCHAR(255),
  `create_by` VARCHAR(255),
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `update_by` VARCHAR(255),
  `update_time` DATETIME,
  `remark` TEXT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_dept (
  `dept_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `parent_id` BIGINT NOT NULL DEFAULT 0,
  `ancestors` VARCHAR(255),
  `dept_name` VARCHAR(255),
  `order_num` BIGINT,
  `leader` VARCHAR(255),
  `phone` VARCHAR(255),
  `email` VARCHAR(255),
  `status` CHAR(1) DEFAULT '0',
  `del_flag` CHAR(1) DEFAULT '0',
  `parent_name` VARCHAR(255),
  `create_by` VARCHAR(255),
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `update_by` VARCHAR(255),
  `update_time` DATETIME,
  `remark` TEXT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_dict_data (
  `dict_code` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `dict_sort` BIGINT,
  `dict_label` VARCHAR(255),
  `dict_value` VARCHAR(255),
  `dict_type` VARCHAR(255),
  `css_class` VARCHAR(255),
  `list_class` VARCHAR(255),
  `is_default` VARCHAR(255),
  `status` CHAR(1) DEFAULT '0',
  `create_by` VARCHAR(255),
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `update_by` VARCHAR(255),
  `update_time` DATETIME,
  `remark` TEXT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_dict_type (
  `dict_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `dict_name` VARCHAR(255),
  `dict_type` VARCHAR(255),
  `status` CHAR(1) DEFAULT '0',
  `create_by` VARCHAR(255),
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `update_by` VARCHAR(255),
  `update_time` DATETIME,
  `remark` TEXT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_logininfor (
  `info_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `user_name` VARCHAR(255),
  `status` CHAR(1) DEFAULT '0',
  `ipaddr` VARCHAR(255),
  `msg` VARCHAR(255),
  `access_time` DATETIME
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_menu (
  `menu_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `menu_name` VARCHAR(255),
  `parent_name` VARCHAR(255),
  `parent_id` BIGINT NOT NULL DEFAULT 0,
  `order_num` BIGINT,
  `path` VARCHAR(255),
  `component` VARCHAR(255),
  `query` VARCHAR(255),
  `route_name` VARCHAR(255),
  `is_frame` VARCHAR(255),
  `is_cache` VARCHAR(255),
  `menu_type` VARCHAR(255),
  `visible` CHAR(1) DEFAULT '0',
  `status` CHAR(1) DEFAULT '0',
  `perms` VARCHAR(255),
  `icon` VARCHAR(255),
  `create_by` VARCHAR(255),
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `update_time` DATETIME,
  `update_by` VARCHAR(255),
  `remark` TEXT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_notice (
  `notice_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `notice_title` VARCHAR(255),
  `notice_type` VARCHAR(255),
  `notice_content` TEXT,
  `status` CHAR(1) DEFAULT '0',
  `create_by` VARCHAR(255),
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `update_by` VARCHAR(255),
  `update_time` DATETIME,
  `remark` TEXT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_oper_log (
  `oper_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255),
  `business_type` BIGINT,
  `method` VARCHAR(255),
  `request_method` VARCHAR(255),
  `operator_type` BIGINT,
  `oper_name` VARCHAR(255),
  `dept_name` VARCHAR(255),
  `oper_url` VARCHAR(255),
  `oper_ip` VARCHAR(255),
  `oper_param` TEXT,
  `json_result` TEXT,
  `status` CHAR(1) DEFAULT '0',
  `error_msg` TEXT,
  `oper_time` DATETIME,
  `cost_time` BIGINT,
  `app_code` VARCHAR(255)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_post (
  `post_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `post_code` VARCHAR(255),
  `post_name` VARCHAR(255),
  `post_sort` BIGINT,
  `status` CHAR(1) DEFAULT '0',
  `create_by` VARCHAR(255),
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `update_by` VARCHAR(255),
  `update_time` DATETIME,
  `remark` TEXT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_role_dept (`role_id` BIGINT, `dept_id` BIGINT, PRIMARY KEY (role_id, dept_id)) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_role (
  `role_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `role_name` VARCHAR(255),
  `role_key` VARCHAR(255),
  `role_sort` BIGINT,
  `data_scope` VARCHAR(255),
  `menu_check_strictly` BIGINT,
  `dept_check_strictly` BIGINT,
  `status` CHAR(1) DEFAULT '0',
  `del_flag` CHAR(1) DEFAULT '0',
  `create_by` VARCHAR(255),
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `update_by` VARCHAR(255),
  `update_time` DATETIME,
  `remark` TEXT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_role_menu (`role_id` BIGINT, `menu_id` BIGINT, PRIMARY KEY (role_id, menu_id)) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_user (
  `user_id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `dept_id` BIGINT,
  `user_name` VARCHAR(255) NOT NULL UNIQUE,
  `nick_name` VARCHAR(255),
  `email` VARCHAR(255),
  `phonenumber` VARCHAR(255),
  `sex` VARCHAR(255),
  `avatar` VARCHAR(255),
  `password` VARCHAR(255),
  `status` CHAR(1) DEFAULT '0',
  `del_flag` CHAR(1) DEFAULT '0',
  `login_ip` VARCHAR(255),
  `login_date` DATETIME,
  `create_by` VARCHAR(255),
  `create_time` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `update_by` VARCHAR(255),
  `update_time` DATETIME,
  `remark` TEXT,
  `user_type` VARCHAR(255),
  `pwd_update_date` DATETIME
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_user_post (`user_id` BIGINT, `post_id` BIGINT, PRIMARY KEY (user_id, post_id)) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE sys_user_role (`user_id` BIGINT, `role_id` BIGINT, PRIMARY KEY (user_id, role_id)) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

INSERT INTO
  sys_dept (dept_id, parent_id, ancestors, dept_name, order_num)
VALUES
  (1, 0, '0', 'Demo', 1);

INSERT INTO
  sys_role (role_id, role_name, role_key, role_sort, data_scope)
VALUES
  (1, '管理员', 'admin', 1, '1');

INSERT INTO
  sys_user (user_id, dept_id, user_name, nick_name, password, phonenumber, create_time)
VALUES
  (1, 1, 'admin', '本地管理员', '$2a$10$0/PEWE7/JkU8N.biTvGMCO4YJk2FynxR2c/6DGqR8dWvMu2AMzooW', '10000000000', NOW());

INSERT INTO
  sys_user_role
VALUES
  (1, 1);
