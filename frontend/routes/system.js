export default {
  name: '系统管理',
  path: '/system',
  icon: 'setting',
  routes: [
    {
      name: '应用管理',
      path: '/system/app',
      component: './System/App',
      access: 'system:app:query',
    },
    {
      name: '账号管理',
      path: '/system/user',
      component: './System/User',
      access: 'system:user:query',
    },
    {
      name: '角色管理',
      path: '/system/role',
      component: './System/Role',
      access: 'system:role:query',
    },
    {
      name: '角色管理',
      path: '/system/role-auth/user/:id',
      component: './System/Role/AuthUser',
      hideInMenu: true,
      access: 'system:role:query',
    },
    {
      name: '菜单管理',
      path: '/system/menu',
      component: './System/Menu',
      access: 'system:menu:query',
    },
    {
      name: '字典管理',
      path: '/system/dict-data',
      component: './System/Dict',
      access: 'system:dict:query',
    },
    {
      name: '字典数据',
      path: '/system/dict-data/index/:id',
      component: './System/DictData',
      hideInMenu: true,
      access: 'system:dict:query',
    },
    {
      name: '岗位管理',
      path: '/system/post',
      component: './System/Post',
      access: 'system:post:query',
    },
    {
      name: '部门管理',
      path: '/system/dept',
      component: './System/Dept',
      access: 'system:dept:query',
    },
    {
      name: '参数设置',
      path: '/system/config',
      component: './System/Config',
      access: 'system:config:query',
    },
    {
      name: '在线会话',
      path: '/system/online',
      component: './System/Online',
      access: 'system:online:list',
    },
    {
      name: '通知公告',
      path: '/system/notice',
      component: './System/Notice',
      access: 'system:notice:list',
    },
    {
      name: '日志管理',
      path: '/system/log',
      routes: [
        {
          name: '操作日志',
          path: '/system/log/operlog',
          component: './System/Operlog',
          access: 'system:operlog:query',
        },
        {
          name: '登录日志',
          path: '/system/log/logininfor',
          component: './System/Logininfor',
          access: 'system:logininfor:query',
        },
      ],
    },
  ],
};
