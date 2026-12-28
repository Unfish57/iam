package com.iam.auth.service;

import static com.iam.common.core.constant.CacheConstants.CAPTCHA_CODE_KEY;
import static com.iam.common.core.constant.CacheConstants.SEND_LOGIN_CODE_LIMIT_KEY;

import com.alibaba.fastjson2.JSON;
import com.aliyun.dysmsapi20170525.Client;
import com.aliyun.dysmsapi20170525.models.SendSmsRequest;
import com.aliyun.dysmsapi20170525.models.SendSmsResponse;
import com.aliyun.teaopenapi.models.Config;
import com.iam.api.domain.SysUser;
import com.iam.api.model.LoginUser;
import com.iam.common.core.constant.Constants;
import com.iam.common.core.domain.ApiResponse;
import com.iam.common.core.enums.UserStatus;
import com.iam.common.core.exception.ServiceException;
import com.iam.common.core.utils.uuid.IdUtils;
import com.iam.data.service.UserService;
import com.iam.redis.service.RedisService;

import lombok.extern.slf4j.Slf4j;

import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import com.iam.auth.config.LoginPolicy;

import java.security.SecureRandom;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * @author unfish
 */
@Slf4j
@Component
public class SysSmsService {
    @Autowired
    private LoginPolicy policy;
    private static final SecureRandom RANDOM = new SecureRandom();

    @Autowired
    private RedisService redisService;

    @Autowired
    private SysPasswordService passwordService;

    @Autowired
    private SysRecordLogService recordLogService;

    @Value("${sms.code.sign}")
    private String sign;

    @Value("${sms.code.template-code}")
    private String templateCode;

    @Value("${sms.code.accessk-key-id}")
    private String accessKeyId;

    @Value("${sms.code.secret-key}")
    private String secretkey;

    @Value("${spring.profiles.active:default}")
    private String activeProfile;

    @Value("${sms.active.static-code}")
    private String staticCode;

    @Value("${sms.active.inactive-env}")
    private String inactiveEnv;

    @Autowired
    private UserService userService;

    public ApiResponse<String> sendCaptchaCode(String userName, String password) {
        if (StringUtils.isAnyBlank(userName, password)) {
            throw new ServiceException("用户名或密码不能为空");
        }

        // 查询当前登录的手机号
        ApiResponse<LoginUser> userResult = userService.info(userName);

        if (ApiResponse.FAIL == userResult.getCode()) {
            throw new ServiceException(userResult.getMsg());
        }

        SysUser user = userResult.getData().getSysUser();
        if (UserStatus.DELETED.getCode().equals(user.getDelFlag())) {
            recordLogService.recordLogininfor(userName, Constants.LOGIN_FAIL, "对不起，您的账号已被删除");
            throw new ServiceException("对不起，您的账号：" + userName + " 已被删除");
        }
        if (UserStatus.DISABLE.getCode().equals(user.getStatus())) {
            recordLogService.recordLogininfor(userName, Constants.LOGIN_FAIL, "用户已停用，请联系管理员");
            throw new ServiceException("对不起，您的账号：" + userName + " 已停用");
        }
        passwordService.validate(user, password);

        var settings = policy.current();
        String sendLimitKey = SEND_LOGIN_CODE_LIMIT_KEY + userName;
        if (!redisService.hasKey(sendLimitKey)) {
            redisService.setCacheObject(sendLimitKey, "LOCK", settings.smsInterval(), TimeUnit.MINUTES);
        } else {
            return ApiResponse.fail("发送验证码过快，请稍候再试！");
        }

        String phone = user.getPhonenumber();
        String uuid = IdUtils.simpleUUID();

        // 指定环境不发送验证码，直接返回
        String[] activeEnv = this.inactiveEnv.split(",");
        // 转为list
        List<String> envs = Arrays.asList(activeEnv);

        if (envs.contains(activeProfile)) {
            // 缓存验证码
            redisService.setCacheObject(
                    CAPTCHA_CODE_KEY + phone,
                    staticCode + ":" + uuid,
                    settings.smsMinutes(),
                    TimeUnit.MINUTES);
            return ApiResponse.ok(uuid, "验证码发送成功");
        }

        // 发送
        String code = getCode();
        HashMap<String, String> params = new HashMap<>();
        params.put("code", code);
        ApiResponse<Boolean> sendResult = sendOTP(phone, params, templateCode);

        if (ApiResponse.isSuccess(sendResult)) {
            // 缓存验证码
            redisService.setCacheObject(
                    CAPTCHA_CODE_KEY + phone, code + ":" + uuid, settings.smsMinutes(), TimeUnit.MINUTES);
            return ApiResponse.ok(uuid, "验证码发送成功");
        }

        return ApiResponse.fail(sendResult.getMsg());
    }

    public ApiResponse<Boolean> sendOTP(String phone, HashMap<String, String> params, String templateCode) {
        try {
            if (StringUtils.isBlank(phone)) {
                return ApiResponse.fail("手机号不能为空");
            }

            Config config = new Config().setAccessKeyId(accessKeyId).setAccessKeySecret(secretkey);

            config.endpoint = "dysmsapi.aliyuncs.com";

            Client client = new Client(config);

            String jsonString = JSON.toJSONString(params);

            SendSmsRequest sendSmsRequest =
                    new SendSmsRequest()
                            .setPhoneNumbers(phone)
                            .setSignName(sign)
                            .setTemplateCode(templateCode)
                            .setTemplateParam(jsonString);

            SendSmsResponse sendSmsResponse = client.sendSms(sendSmsRequest);

            String resultCode = sendSmsResponse.body.code;
            Integer statusCode = sendSmsResponse.getStatusCode();
            String message = sendSmsResponse.getBody().getMessage();
            if ("OK".equals(resultCode) && Integer.valueOf(200).equals(statusCode)) {
                return ApiResponse.ok(true, "发送验证码成功");
            }

            return ApiResponse.fail(false, message);
        } catch (Exception e) {
            log.error("短信服务调用失败，异常类型 {}", e.getClass().getSimpleName());
            return ApiResponse.fail(false, "短信服务暂不可用");
        }
    }

    public String getCode() {
        // 随机生成6位数字验证码
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }
}
