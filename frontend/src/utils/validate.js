/**
 * 手机号码正则
 */
export const phoneNumberReg = /^1[3|4|5|6|7|8|9][0-9]{9}$/;

// 与后端 PasswordPolicy 保持一致。登录时允许旧密码，改密时才校验新规则。
const userPasswordReg = /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9])[!-~]{8,20}$/;
const simplePassword =
  /^(?:[0-9]*(?:admin|administrator|password|passwd|qwerty|abc|abcd|abcdef|welcome|letmein|test|root|user)[0-9]*|[0-9]*(?:a|aa|ab)[0-9]+|(.{1,6})\1+)$/;

export const passwordRule = {
  required: true,
  async validator(_, value) {
    if (!value || !userPasswordReg.test(value)) {
      throw new Error('密码须为8至20位，包含大小写英文字母、数字和特殊字符，不能含空格');
    }
    if (simplePassword.test(value.toLowerCase().replace(/[^a-z0-9]/g, ''))) {
      throw new Error('密码过于简单，请避免常见单词加数字或重复组合');
    }
  },
};
