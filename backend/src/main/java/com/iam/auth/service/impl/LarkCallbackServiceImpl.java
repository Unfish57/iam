package com.iam.auth.service.impl;

import com.alibaba.fastjson2.JSONArray;
import com.alibaba.fastjson2.JSONObject;
import com.iam.api.domain.SysUser;
import com.iam.auth.config.LarkConfig;
import com.iam.auth.service.LarkCallbackService;
import com.iam.common.core.enums.UserStatus;
import com.iam.common.core.exception.ServiceException;
import com.iam.data.service.ISysUserService;
import com.iam.redis.service.RedisService;
import com.iam.security.utils.PasswordPolicy;
import com.iam.security.utils.SecurityUtils;

import lombok.extern.slf4j.Slf4j;

import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Base64;
import java.util.concurrent.TimeUnit;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * 飞书事件回调处理实现
 *
 * <p>解密: AES-256-CBC, key=sha256(encryptKey).digest(), iv=密文前16字节 事件:
 * contact.user.created_v3入职创建账号, contact.user.deleted_v3离职冻结账号(均幂等)
 *
 * @author unfish
 */
@Service
@Slf4j
public class LarkCallbackServiceImpl implements LarkCallbackService {

    private static final String EVENT_USER_CREATED = "contact.user.created_v3";
    private static final String EVENT_USER_DELETED = "contact.user.deleted_v3";

    /**
     * 飞书开放平台API基础地址
     */
    private static final String LARK_API_BASE = "https://open.feishu.cn/open-apis";

    /**
     * tenant_access_token缓存key前缀
     */
    private static final String TENANT_TOKEN_KEY_PREFIX = "lark:tenant_token:";

    private final RestTemplate restTemplate = new RestTemplate();

    @Autowired
    private LarkConfig larkConfig;

    @Autowired
    private ISysUserService userService;

    @Autowired
    private RedisService redisService;

    @Override
    public String handle(String appKey, String body) throws Exception {
        LarkConfig.AppConfig app = larkConfig.getApp(appKey);
        String encryptKey = app.getEncryptKey();
        JSONObject reqJson = JSONObject.parseObject(body);

        // 1. 加密模式先解密
        if (reqJson != null && reqJson.containsKey("encrypt")) {
            if (StringUtils.isBlank(encryptKey)) {
                throw new ServiceException("未配置encryptKey,无法处理加密回调");
            }
            String encrypted = reqJson.getString("encrypt");
            log.info("飞书加密回调");
            reqJson = JSONObject.parseObject(decrypt(encryptKey, encrypted));
        }

        // 2. URL验证
        if (reqJson != null && "url_verification".equals(reqJson.getString("type"))) {
            String challenge = reqJson.getString("challenge");
            if (StringUtils.isBlank(challenge)) {
                throw new ServiceException("缺少challenge字段");
            }
            log.info("飞书回调URL验证成功, appKey={}", appKey);
            return reqJson.toJSONString();
        }

        // 3. 事件分发
        if (reqJson == null) {
            throw new ServiceException("回调请求体为空");
        }
        JSONObject header = reqJson.getJSONObject("header");
        String eventType = header == null ? null : header.getString("event_type");
        JSONObject event = reqJson.getJSONObject("event");
        log.info("飞书事件回调, appKey={}, eventType={}", appKey, eventType);
        if (event == null) {
            return "{}";
        }
        switch (eventType == null ? "" : eventType) {
            case EVENT_USER_CREATED:
                createUser(appKey, event);
                break;
            case EVENT_USER_DELETED:
                freezeUser(appKey, event);
                break;
            default:
                log.info("未处理的事件类型, appKey={}, eventType={}", appKey, eventType);
        }
        return "{}";
    }

    /**
     * 员工入职: 自动创建账号(幂等)
     *
     * <p>1. 已存在账号(按openId): 若冻结则解冻 2. 存量账号(按手机号): 绑定openId并解冻 3. 均不存在: 创建新账号, 不分配角色
     */
    private void createUser(String appKey, JSONObject event) {
        JSONObject object = event.getJSONObject("object");
        if (object == null) {
            log.warn("飞书入职事件缺少object, 跳过, appKey={}", appKey);
            return;
        }
        String openId = object.getString("open_id");
        String name = object.getString("name");
        String mobile = normalizeMobile(object.getString("mobile"));
        String email = object.getString("email");
        if (StringUtils.isBlank(openId)) {
            log.warn("飞书入职事件缺少open_id, 跳过, appKey={}", appKey);
            return;
        }

        // 幂等: 已存在账号则解冻并补充绑定
        SysUser exist = findByOpenId(openId, appKey);
        if (exist != null) {
            if (UserStatus.DISABLE.getCode().equals(exist.getStatus())) {
                SysUser update = new SysUser();
                update.setUserId(exist.getUserId());
                update.setStatus(UserStatus.OK.getCode());
                userService.updateUserStatus(update);
                log.info("飞书入职: 重新入职解冻账号, userId={}, appKey={}", exist.getUserId(), appKey);
            }
            return;
        }

        // 兜底: 按手机号匹配存量账号, 绑定openId并解冻
        if (StringUtils.isNotBlank(mobile)) {
            SysUser byMobile = userService.selectUserByUserName(mobile);
            if (byMobile != null) {
                SysUser update = new SysUser();
                update.setUserId(byMobile.getUserId());
                if ("cs".equals(appKey)) {
                    update.setOpenIdCs(openId);
                } else {
                    update.setOpenId(openId);
                }
                if (UserStatus.DISABLE.getCode().equals(byMobile.getStatus())) {
                    update.setStatus(UserStatus.OK.getCode());
                }
                userService.insertOpenId(update);
                log.info(
                    "飞书入职: 存量账号绑定飞书openId, userId={}, appKey={}", byMobile.getUserId(), appKey);
                return;
            }
        }

        // 创建新账号, 不分配角色
        SysUser user = new SysUser();
        user.setUserName(StringUtils.isNotBlank(mobile) ? mobile : "lark_" + openId);
        user.setNickName(name);
        user.setPhonenumber(mobile);
        user.setEmail(email);
        user.setPassword(SecurityUtils.encryptPassword(PasswordPolicy.temporary()));
        user.setStatus(UserStatus.OK.getCode());
        user.setCreateBy("lark");
        if ("cs".equals(appKey)) {
            user.setOpenIdCs(openId);
        } else {
            user.setOpenId(openId);
        }
        userService.insertUser(user);
        log.info(
            "飞书入职: 创建账号成功, userId={}, appKey={}",
            user.getUserId(),
            appKey);
        // 随机初始密码仅保存摘要，员工通过企业登录或受控重置流程访问。
        sendAccountMessage(appKey, openId);
    }

    /**
     * 员工离职: 自动冻结账号(幂等)
     *
     * <p>1. 按openId查询, 查不到再按手机号兜底 2. 已冻结或未找到账号直接跳过
     */
    private void freezeUser(String appKey, JSONObject event) {
        JSONObject object = event.getJSONObject("object");
        if (object == null) {
            log.warn("飞书离职事件缺少object, 跳过, appKey={}", appKey);
            return;
        }
        String openId = object.getString("open_id");
        String mobile = normalizeMobile(object.getString("mobile"));
        String name = object.getString("name");

        SysUser exist = null;
        if (StringUtils.isNotBlank(openId)) {
            exist = findByOpenId(openId, appKey);
        }
        if (exist == null && StringUtils.isNotBlank(mobile)) {
            exist = userService.selectUserByUserName(mobile);
        }
        if (exist == null) {
            log.info("飞书离职: 未找到对应账号");
            return;
        }
        if (UserStatus.DISABLE.getCode().equals(exist.getStatus())) {
            log.info("飞书离职: 账号已冻结, 跳过, userId={}", exist.getUserId());
            return;
        }
        SysUser update = new SysUser();
        update.setUserId(exist.getUserId());
        update.setStatus(UserStatus.DISABLE.getCode());
        userService.updateUserStatus(update);
        log.info(
            "飞书离职: 冻结账号成功, userId={}, appKey={}",
            exist.getUserId(),
            appKey);
    }

    /**
     * 按主体查询用户
     */
    private SysUser findByOpenId(String openId, String appKey) {
        if ("cs".equals(appKey)) {
            return userService.selectuserByOpenIdCs(openId);
        }
        return userService.selectuserByOpenId(openId);
    }

    /**
     * 通知员工账号已开通，避免将凭证写入消息历史。
     */
    private void sendAccountMessage(String appKey, String openId) {
        try {
            LarkConfig.AppConfig app = larkConfig.getApp(appKey);
            JSONObject card = new JSONObject();
            JSONObject header = new JSONObject();
            header.put("template", "orange");
            JSONObject title = new JSONObject();
            title.put("tag", "plain_text");
            title.put("content", "管理后台用户账号创建通知");
            header.put("title", title);
            card.put("header", header);
            JSONArray elements = new JSONArray();
            elements.add(buildTextElement("账号已开通，请使用企业登录或联系管理员设置密码。"));
            if (StringUtils.isNotBlank(app.getAdminUrl())) {
                elements.add(buildButtonElement("查看", app.getAdminUrl()));
            }
            card.put("elements", elements);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.add("Authorization", "Bearer " + getTenantAccessToken(app));
            JSONObject body = new JSONObject();
            body.put("receive_id", openId);
            body.put("msg_type", "interactive");
            body.put("content", card.toJSONString());

            ResponseEntity<String> res =
                restTemplate.exchange(
                    LARK_API_BASE + "/im/v1/messages?receive_id_type=open_id",
                    HttpMethod.POST,
                    new HttpEntity<>(body.toJSONString(), headers),
                    String.class);
            if (!res.getStatusCode().is2xxSuccessful()) {
                log.error("飞书账号开通通知失败");
            }
        } catch (Exception e) {
            log.error("飞书账号开通通知失败，异常类型 {}", e.getClass().getSimpleName());
        }
    }

    /**
     * 获取应用tenant_access_token(Redis缓存30分钟)
     */
    private String getTenantAccessToken(LarkConfig.AppConfig app) {
        String cacheKey = TENANT_TOKEN_KEY_PREFIX + app.getAppId();
        String cached = redisService.getCacheObject(cacheKey);
        if (StringUtils.isNotBlank(cached)) {
            return cached;
        }
        JSONObject req = new JSONObject();
        req.put("app_id", app.getAppId());
        req.put("app_secret", app.getAppSecret());
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<JSONObject> res =
            restTemplate.exchange(
                LARK_API_BASE + "/auth/v3/tenant_access_token/internal",
                HttpMethod.POST,
                new HttpEntity<>(req.toJSONString(), headers),
                JSONObject.class);
        if (!res.getStatusCode().is2xxSuccessful()
            || res.getBody() == null
            || res.getBody().getInteger("code") != 0) {
            log.error("获取飞书tenant_access_token失败");
            throw new ServiceException("获取飞书tenant_access_token失败");
        }
        String token = res.getBody().getString("tenant_access_token");
        redisService.setCacheObject(cacheKey, token, 30L, TimeUnit.MINUTES);
        return token;
    }

    private JSONObject buildTextElement(String content) {
        JSONObject text = new JSONObject();
        text.put("tag", "lark_md");
        text.put("content", content);
        JSONObject element = new JSONObject();
        element.put("tag", "div");
        element.put("text", text);
        return element;
    }

    private JSONObject buildButtonElement(String text, String url) {
        JSONObject btnText = new JSONObject();
        btnText.put("tag", "lark_md");
        btnText.put("content", text);
        JSONObject button = new JSONObject();
        button.put("tag", "button");
        button.put("text", btnText);
        button.put("url", url);
        button.put("type", "default");
        button.put("value", new JSONObject());
        JSONObject action = new JSONObject();
        action.put("tag", "action");
        JSONArray actions = new JSONArray();
        actions.add(button);
        action.put("actions", actions);
        return action;
    }

    /**
     * 手机号规范化: 去空格、去+86前缀
     */
    private String normalizeMobile(String mobile) {
        if (StringUtils.isBlank(mobile)) {
            return mobile;
        }
        return mobile.replaceAll("\\s+", "").replace("+86", "");
    }

    /**
     * 解密: AES-256-CBC, key=sha256(encryptKey).digest(), iv=密文前16字节
     *
     * <p>填充方式与飞书官方demo保持一致: NOPADDING + 手动去除尾部填充字节 (飞书服务端非标准PKCS7填充,
     * 使用PKCS5Padding会抛BadPaddingException)
     */
    private String decrypt(String encryptKey, String encryptData) throws Exception {
        byte[] encrypted = Base64.getDecoder().decode(encryptData);
        byte[] key = sha256(encryptKey);
        byte[] iv = Arrays.copyOfRange(encrypted, 0, 16);
        byte[] data = Arrays.copyOfRange(encrypted, 16, encrypted.length);
        Cipher cipher = Cipher.getInstance("AES/CBC/NOPADDING");
        cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new IvParameterSpec(iv));
        byte[] r = cipher.doFinal(data);
        // 去除尾部填充字节(兼容PKCS7/Zero填充)
        if (r.length > 0) {
            int p = r.length - 1;
            for (; p >= 0 && r[p] <= 16; p--) {
            }
            if (p != r.length - 1) {
                byte[] rr = new byte[p + 1];
                System.arraycopy(r, 0, rr, 0, p + 1);
                r = rr;
            }
        }
        return new String(r, StandardCharsets.UTF_8);
    }

    private byte[] sha256(String content) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return md.digest(content.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256不可用", e);
        }
    }
}
