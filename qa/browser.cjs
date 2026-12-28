if (process.env.IAM_DISPOSABLE_QA !== 'yes') throw Error('仅限隔离测试环境');
const { chromium } = require('playwright');
const { watchPage } = require('./check-response.cjs');
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1550, height: 960 } });
    p.setDefaultTimeout(5000);
    const root = 'http://127.0.0.1:28080';
    watchPage(p);
    await p.goto(root + '/user/login');
    for (let [name, value] of [
      ['username', 'admin'],
      ['password', '@Admin1234'],
    ])
      await p.locator('#' + name).fill(value);
    // 直接填入模拟码不能代替申请一次性登录标识。
    await p.locator('#code').fill('123456');
    await p.getByRole('button', { name: /登\s*录/ }).click();
    await p.getByText('请先点击右侧「获取验证码」', { exact: true }).waitFor();
    await p.getByText('获取验证码', { exact: true }).click();
    await p.getByText('验证码已发送').waitFor();
    await p.locator('#code').fill('123456');
    await p.getByRole('button', { name: /登\s*录/ }).click();
    await p.waitForURL('**/home');
    await require('./console.cjs')(p, root);
    await require('./management-ui.cjs')(p, root);
    for (let path of [
      'home',
      'user/center',
      ...[
        'app',
        'user',
        'role',
        'role-auth/user/1',
        'menu',
        'dict-data',
        'dict-data/index/1',
        'post',
        'dept',
        'config',
        'online',
        'notice',
        'log/operlog',
        'log/logininfor',
      ].map((x) => 'system/' + x),
    ]) {
      await p.goto(root + '/' + path, { waitUntil: 'networkidle' });
      let txt = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
      console.log(path, txt.slice(-195));
      if (/Something went wrong|系统异常|Cannot read/.test(txt)) process.exitCode = 1;
      const btn = p.getByRole('button', { name: /新\s*建|新\s*增|添\s*加/ }).first();
      if (await btn.isVisible()) {
        await btn.click();
        await p.waitForTimeout(550);
        console.log('form', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(-90));
      }
    }
    const tag = 'browser' + Date.now().toString().slice(-6);
    const ok = () =>
      p
        .getByRole('button', { name: /^(OK|确\s*定)$/ })
        .last()
        .click();
    for (const [page, fields, key] of [
      [
        'user',
        {
          userName: tag,
          nickName: tag,
          phonenumber: '13800' + tag.slice(-6),
          email: tag + '@example.com',
          password: 'UserTest2026!',
        },
        'nickName',
      ],
      ['dept', { deptName: tag }, 'deptName'],
      ['menu', { menuName: tag, perms: tag, path: tag }, 'menuName'],
      ['dict-data/index/1', { dictLabel: tag, dictValue: tag, dictSort: '5' }, 'dictLabel'],
      ['role', { roleName: tag, roleKey: tag }, 'roleName'],
      [
        'app',
        {
          appCode: tag,
          appName: tag,
          description: 'Demo',
          icon: '/favicon.ico',
          redirectUrl: '/home',
        },
        'appName',
      ],
      ['post', { postName: tag, postCode: tag, postSort: '2' }, 'postName'],
      ['config', { configName: tag, configKey: tag, configValue: 'Sample' }, 'configName'],
      ['dict-data', { dictName: tag, dictType: tag, remark: 'QA' }, 'dictName'],
    ]) {
      try {
        await p.goto(root + '/system/' + page, { waitUntil: 'networkidle' });
        await p
          .getByRole('button', { name: /新\s*建/ })
          .first()
          .click();
        const modal = p.getByRole('dialog');
        for (const [id, v] of Object.entries(fields)) await modal.locator('#' + id).fill(v);
        if (page === 'user' || page === 'dept') {
          const select = async (id, text) => {
            await modal.locator('#' + id).click();
            await p
              .locator('.ant-select-dropdown:visible')
              .getByText(text, { exact: true })
              .first()
              .click();
            await modal
              .getByText(page === 'user' ? '用户昵称' : '部门名称', {
                exact: true,
              })
              .click();
          };
          await select(page === 'dept' ? 'parentId' : 'deptId', 'Demo');
          if (page === 'user') {
            await select('postIds', '普通员工');
            await select('roleIds', '普通用户');
          }
        }
        await ok();
        if (page === 'dept')
          await p.locator('.ant-table-row-expand-icon-collapsed').first().click();
        const row = p.getByRole('row').filter({ hasText: tag });
        await row.getByText('编辑').click();
        await modal.locator('#' + key).fill(tag + 'edit');
        await ok();
        const changed = p.getByRole('row').filter({ hasText: tag + 'edit' });
        if (page === 'dept' && (await p.locator('.ant-table-row-expand-icon-collapsed').count()))
          await p.locator('.ant-table-row-expand-icon-collapsed').first().click();
        if (page === 'user') {
          await changed.getByText('更多').hover();
          await p.getByRole('menuitem', { name: '分配角色' }).click();
          await p.getByRole('dialog').waitFor();
          await p.getByRole('dialog').getByText('普通用户').first().waitFor();
          await ok();
          await p.getByRole('dialog').waitFor({ state: 'hidden' });
          await changed.getByText('更多').hover();
          await p.getByRole('menuitem', { name: '密码重置' }).click();
          for (const id of ['password', 'confirm_password'])
            await modal.locator('#' + id).fill('ResetTest2026!');
          await ok();
          await modal.waitFor({ state: 'hidden' });
          for (const state of ['false', 'true']) {
            await changed.getByRole('switch').click();
            await ok();
            await changed.locator('[role=switch][aria-checked="' + state + '"]').waitFor();
          }
          console.log('CREATE EDIT ASSIGN RESET STATUS OK user');
          continue;
        }
        await changed.getByText('删除').click();
        await ok();
        await changed.waitFor({ state: 'detached' });
        console.log('CRUD OK', page);
      } catch (e) {
        process.exitCode = 1;
        console.log(
          'FAIL',
          page,
          e.message.slice(0, 190),
          (await p.locator('body').innerText()).slice(-150),
        );
      }
    }

    await p.goto(root + '/system/role', { waitUntil: 'networkidle' });
    await p.locator('#roleName:visible').fill('普通用户');
    await p.getByRole('button', { name: /查\s*询/ }).click();
    await p.getByRole('row').filter({ hasText: 'admin' }).waitFor({ state: 'hidden' });
    await p.getByRole('button', { name: /重\s*置/ }).click();
    await p.getByRole('row').filter({ hasText: 'admin' }).waitFor();
    console.log('search and reset OK');
    await p.getByText('主题', { exact: true }).hover();
    await p.getByRole('menuitem', { name: '活力橙', exact: true }).click();
    await p.getByText('主题', { exact: true }).hover();
    await p.getByRole('menuitem', { name: '科技蓝', exact: true }).click();
    console.log('theme OK');
    await p.goto(root + '/system/log/operlog', { waitUntil: 'networkidle' });
    const page2 = p.locator('.ant-pagination-item-2').first();
    if (await page2.isVisible()) {
      const request = p.waitForRequest(
        (r) => r.url().includes('operlog/list') && r.url().includes('pageNum=2'),
      );
      await page2.click();
      await request;
      console.log('pagination OK');
    }
    await p.getByText('查看', { exact: true }).first().click();
    await p.getByText('操作日志记录', { exact: true }).waitFor();
    console.log('log detail OK');
    await p.goto(root + '/user/center', { waitUntil: 'networkidle' });
    await p.locator('#email').fill('qa@example.com');
    await p.getByRole('button', { name: /提\s*交/ }).click();
    await p.getByText('修改成功', { exact: true }).waitFor();
    await p.reload({ waitUntil: 'networkidle' });
    await p.getByText('qa@example.com', { exact: true }).first().waitFor();
    console.log('profile OK');
    // 初始化管理员的演示口令不能重新设置，用读者账号验证改密和恢复。
    await p.getByText('本地管理员', { exact: true }).first().hover();
    await p.getByRole('menuitem', { name: '退出登录' }).click();
    await p.waitForURL('**/user/login**');
    await p.fill('#username', 'reader');
    await p.fill('#password', 'IamRead2026!');
    await p.getByText('获取验证码', { exact: true }).click();
    await p.getByText('验证码已发送').waitFor();
    await p.fill('#code', '123456');
    await p.getByRole('button', { name: /登\s*录/ }).click();
    await p.waitForURL('**/user/center');
    await p.getByText('重置密码', { exact: true }).click();
    await p.fill('#oldPassword', 'IamRead2026!');
    await p.fill('#newPassword', 'Password123!');
    await p.fill('#confirmPassword', 'Password123!');
    await p.getByRole('button', { name: /提\s*交/ }).click();
    await p
      .getByText(/密码过于简单/)
      .first()
      .waitFor();
    console.log('weak password rejected OK');
    for (const [oldPwd, newPwd] of [
      ['IamRead2026!', 'TempLocal2026!'],
      ['TempLocal2026!', 'IamRead2026!'],
    ]) {
      await p.locator('#oldPassword').fill(oldPwd);
      await p.locator('#newPassword').fill(newPwd);
      await p.locator('#confirmPassword').fill(newPwd);
      const reply = p.waitForResponse((r) => r.url().endsWith('/profile/updatePwd'));
      await p.getByRole('button', { name: /提\s*交/ }).click();
      if ((await (await reply).json()).code !== 200) throw Error('password update failed');
    }
    console.log('password change and restore OK');
    await p.getByText('报表读者', { exact: true }).first().hover();
    // 等待退出接口的响应体读取完毕，再关闭浏览器。
    const logout = p.waitForResponse((r) => r.url().endsWith('/auth/logout'));
    await p.getByRole('menuitem', { name: '退出登录' }).click();
    await p.waitForURL('**/user/login**');
    if (Number((await (await logout).json()).code) !== 200) throw Error('logout failed');
    console.log('logout OK');
  } finally {
    await browser.close();
  }
})();
