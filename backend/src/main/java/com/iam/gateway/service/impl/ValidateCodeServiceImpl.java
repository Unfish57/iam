package com.iam.gateway.service.impl;

import com.iam.api.domain.SysUser;
import com.iam.api.model.LoginUser;
import com.iam.auth.utils.AESUtil;
import com.iam.common.core.constant.CacheConstants;
import com.iam.common.core.domain.ApiResponse;
import com.iam.common.core.exception.CaptchaException;
import com.iam.common.core.exception.ServiceException;
import com.iam.common.core.utils.StringUtils;
import com.iam.data.service.UserService;
import com.iam.gateway.service.ValidateCodeService;
import com.iam.redis.service.RedisService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * 验证码实现处理
 *
 * @author unfish
 */
@Service
public class ValidateCodeServiceImpl implements ValidateCodeService {
    @Autowired
    private RedisService redisService;

    @Autowired
    private UserService userService;

    @Value("${aes.key}")
    private String AES_KEY;

    @Value("${aes.iv}")
    private String AES_IV;

    /**
     * 校验验证码
     */
    @Override
    public void checkCaptcha(String username, String code, String uuid) throws Exception {
        if (StringUtils.isEmpty(code)) {
            throw new CaptchaException("验证码不能为空");
        }

        String decryptUserName = AESUtil.decrypt(AES_KEY, AES_IV, username);

        ApiResponse<LoginUser> userResult = userService.info(decryptUserName);

        if (ApiResponse.FAIL == userResult.getCode()) {
            throw new ServiceException(userResult.getMsg());
        }
        SysUser user = userResult.getData().getSysUser();
        String phone = user.getPhonenumber();

        String verifyKey = CacheConstants.CAPTCHA_CODE_KEY + phone;
        // 原子取出并删除，防止同一验证码被重复使用。
        String result = redisService.takeCode(verifyKey);
        if (result == null) {
            throw new CaptchaException("验证码已失效");
        }
        String[] split = result.split(":");
        String cacheCode = split[0];
        String cacheUuid = split[1];

        if (!cacheCode.equalsIgnoreCase(code) || !cacheUuid.equals(uuid)) {
            throw new CaptchaException("验证码错误");
        }
    }
}
