SET NAMES utf8mb4;

START TRANSACTION;

INSERT INTO
  sys_dict_type (dict_name, dict_type, create_time)
SELECT
  '启用状态',
  'sys_normal_disable',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_type
    WHERE
      dict_type = 'sys_normal_disable'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  0,
  '正常',
  '0',
  'sys_normal_disable',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_normal_disable'
      AND dict_value = '0'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  1,
  '停用',
  '1',
  'sys_normal_disable',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_normal_disable'
      AND dict_value = '1'
  );

INSERT INTO
  sys_dict_type (dict_name, dict_type, create_time)
SELECT
  '操作状态',
  'sys_common_status',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_type
    WHERE
      dict_type = 'sys_common_status'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  0,
  '成功',
  '0',
  'sys_common_status',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_common_status'
      AND dict_value = '0'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  1,
  '失败',
  '1',
  'sys_common_status',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_common_status'
      AND dict_value = '1'
  );

INSERT INTO
  sys_dict_type (dict_name, dict_type, create_time)
SELECT
  '显示状态',
  'sys_show_hide',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_type
    WHERE
      dict_type = 'sys_show_hide'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  0,
  '显示',
  '0',
  'sys_show_hide',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_show_hide'
      AND dict_value = '0'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  1,
  '隐藏',
  '1',
  'sys_show_hide',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_show_hide'
      AND dict_value = '1'
  );

INSERT INTO
  sys_dict_type (dict_name, dict_type, create_time)
SELECT
  '用户性别',
  'sys_user_sex',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_type
    WHERE
      dict_type = 'sys_user_sex'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  0,
  '男',
  '0',
  'sys_user_sex',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_user_sex'
      AND dict_value = '0'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  1,
  '女',
  '1',
  'sys_user_sex',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_user_sex'
      AND dict_value = '1'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  2,
  '未知',
  '2',
  'sys_user_sex',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_user_sex'
      AND dict_value = '2'
  );

INSERT INTO
  sys_dict_type (dict_name, dict_type, create_time)
SELECT
  '是否',
  'sys_yes_no',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_type
    WHERE
      dict_type = 'sys_yes_no'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  0,
  '是',
  'Y',
  'sys_yes_no',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_yes_no'
      AND dict_value = 'Y'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  1,
  '否',
  'N',
  'sys_yes_no',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_yes_no'
      AND dict_value = 'N'
  );

INSERT INTO
  sys_dict_type (dict_name, dict_type, create_time)
SELECT
  '操作类型',
  'sys_oper_type',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_type
    WHERE
      dict_type = 'sys_oper_type'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  0,
  '其他',
  '0',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '0'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  1,
  '新增',
  '1',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '1'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  2,
  '修改',
  '2',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '2'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  3,
  '删除',
  '3',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '3'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  4,
  '授权',
  '4',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '4'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  5,
  '导出',
  '5',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '5'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  6,
  '导入',
  '6',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '6'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  7,
  '强退',
  '7',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '7'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  8,
  '生成代码',
  '8',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '8'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  9,
  '清空数据',
  '9',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '9'
  );

INSERT INTO
  sys_dict_data (dict_sort, dict_label, dict_value, dict_type, is_default, list_class, create_time)
SELECT
  10,
  '查询',
  '10',
  'sys_oper_type',
  'N',
  'default',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_dict_data
    WHERE
      dict_type = 'sys_oper_type'
      AND dict_value = '10'
  );

UPDATE sys_role
SET
  create_time = NOW()
WHERE
  role_id = 1
  AND role_key = 'admin'
  AND create_time IS NULL;

UPDATE sys_dept
SET
  create_time = NOW()
WHERE
  dept_id = 1
  AND dept_name = 'Demo'
  AND create_time IS NULL;

UPDATE sys_menu
SET
  create_time = NOW()
WHERE
  menu_id BETWEEN 1 AND 5
  AND create_time IS NULL;

INSERT INTO
  sys_post (post_code, post_name, post_sort, create_time)
SELECT
  'staff',
  '普通员工',
  1,
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_post
  );

INSERT INTO
  sys_role (role_name, role_key, role_sort, data_scope, create_time)
SELECT
  '普通用户',
  'member',
  2,
  '5',
  NOW()
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      sys_role
    WHERE
      role_id <> 1
      AND del_flag = '0'
  );

COMMIT;
