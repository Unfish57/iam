package com.iam.auth.service.impl;

import com.iam.api.domain.SysUser;
import com.iam.api.model.LoginUser;
import com.iam.auth.config.AesProperties;
import com.iam.auth.config.LarkConfig;
import com.iam.auth.req.LarkBindReq;
import com.iam.auth.req.LarkLoginReq;
import com.iam.auth.res.LarkLoginRes;
import com.iam.auth.res.LarkUserInfoRes;
import com.iam.auth.service.LarkLoginService;
import com.iam.auth.service.SysLoginService;
import com.iam.auth.service.SysPasswordService;
import com.iam.auth.utils.AESUtil;
import com.iam.common.core.domain.ApiResponse;
import com.iam.data.service.ISysUserService;
import com.iam.security.service.TokenService;

import lombok.extern.slf4j.Slf4j;

import org.apache.commons.lang3.ObjectUtils;
import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

import javax.crypto.IllegalBlockSizeException;

/**
 * @author unfish
 */
@Service
@Slf4j
public class LarkLoginServiceImpl implements LarkLoginService {
    private final RestTemplate restTemplate = new RestTemplate();
    private final String GRANT_TYPE = "authorization_code";
    private final String UNDEFINED = "undefined";

    @Autowired
    private AesProperties aesProperties;

    @Autowired
    private LarkConfig larkConfig;

    @Autowired
    private ISysUserService userService;

    @Autowired
    private SysLoginService sysLoginService;

    @Autowired
    private TokenService tokenService;

    @Autowired
    private SysPasswordService passwordService;

    @Override
    public ApiResponse<Map<String, Object>> login(String code, String appKey) {
        try {
            LarkConfig.AppConfig app = larkConfig.getApp(appKey);
            String accessToken = getAccessToken(code, app);
            LarkUserInfoRes userInfo = getUserInfo(accessToken, app);
            SysUser user = findByOpenId(userInfo.getData().getOpenId(), appKey);
            if (ObjectUtils.isEmpty(user)) {
                // 用户不存在，提示绑定用户
                String openId = userInfo.getData().getOpenId();
                String encrypt =
                        AESUtil.encrypt(aesProperties.getKey(), aesProperties.getIv(), openId);
                return ApiResponse.ok(Map.of("open_id", encrypt));
            }
            // 用户存在，发放Token
            LoginUser loginUser = sysLoginService.sysLogin(user.getUserName());

            // 获取登录token
            Map<String, Object> token = tokenService.createToken(loginUser);
            return ApiResponse.ok(token);
        } catch (HttpClientErrorException he) {
            log.warn("飞书授权失败，状态码 {}", he.getStatusCode().value());
            return ApiResponse.fail("飞书授权失败，请重新登录");
        } catch (IllegalBlockSizeException ie) {
            log.warn("飞书登录解密失败");
            return ApiResponse.fail("解密异常,请联系管理员");
        } catch (Exception e) {
            log.error("飞书请求异常，类型 {}", e.getClass().getSimpleName());

            return ApiResponse.fail("飞书请求失败，请稍后再试");
        }
    }

    @Override
    public ApiResponse<Map<String, Object>> bind(LarkBindReq req) {
        try {
            String userName =
                    AESUtil.decrypt(
                            aesProperties.getKey(), aesProperties.getIv(), req.getUserName());
            String password =
                    AESUtil.decrypt(
                            aesProperties.getKey(), aesProperties.getIv(), req.getPassword());
            String openId =
                    AESUtil.decrypt(aesProperties.getKey(), aesProperties.getIv(), req.getOpenId());

            if (StringUtils.isEmpty(openId) || UNDEFINED.equalsIgnoreCase(openId.trim())) {
                return ApiResponse.fail("openId不合法 " + openId);
            }
            SysUser sysUser = userService.selectUserByUserName(userName);
            if (ObjectUtils.isEmpty(sysUser)) {
                return ApiResponse.fail("用户名或密码错误");
            }
            passwordService.validate(sysUser, password);

            SysUser user = new SysUser();
            user.setUserId(sysUser.getUserId());
            if ("cs".equals(req.getAppKey())) {
                // 第二主体绑定对应的 openId
                user.setOpenIdCs(openId);
            } else {
                // 默认原主体绑定原openId
                user.setOpenId(openId);
            }
            // 校验成功，绑定openId
            boolean flag = userService.insertOpenId(user);
            if (!flag) {
                return ApiResponse.fail("绑定失败,请联系管理员");
            }

            // 绑定成功，登录并发放token
            LoginUser loginUser = sysLoginService.sysLogin(sysUser.getUserName());

            // 获取登录token
            Map<String, Object> token = tokenService.createToken(loginUser);
            return ApiResponse.ok(token);
        } catch (IllegalBlockSizeException ie) {
            log.warn("飞书登录解密失败");
            return ApiResponse.fail("解密异常");
        } catch (Exception e) {
            log.error("飞书请求异常，类型 {}", e.getClass().getSimpleName());
            return ApiResponse.fail("飞书请求失败，请稍后再试");
        }
    }

    /**
     * 按主体查询用户
     *
     * @param openId 飞书openId
     * @param appKey 主体标识: lark-原主体(默认), cs-第二主体
     * @return 用户对象
     */
    private SysUser findByOpenId(String openId, String appKey) {
        if ("cs".equals(appKey)) {
            return userService.selectuserByOpenIdCs(openId);
        }
        return userService.selectuserByOpenId(openId);
    }

    private String getAccessToken(String code, LarkConfig.AppConfig app) throws Exception {
        String codeDecrypt = AESUtil.decrypt(aesProperties.getKey(), aesProperties.getIv(), code);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        LarkLoginReq req = new LarkLoginReq();
        req.setGrantType(GRANT_TYPE);
        req.setClientId(app.getAppId());
        req.setClientSecret(app.getAppSecret());
        req.setRedirectUri(app.getRedirectUrl());
        req.setCode(codeDecrypt);

        HttpEntity<LarkLoginReq> entity = new HttpEntity<>(req, headers);
        ResponseEntity<LarkLoginRes> tokenRes =
                restTemplate.exchange(
                        app.getAccessTokenUrl(), HttpMethod.POST, entity, LarkLoginRes.class);
        if (!tokenRes.getStatusCode().is2xxSuccessful()
                || tokenRes.getBody() == null
                || tokenRes.getBody().getCode() != 0
                || StringUtils.isEmpty(tokenRes.getBody().getAccessToken())) {
            log.warn("飞书授权或用户查询失败");
            throw new RuntimeException("飞书登录失败");
        }
        return tokenRes.getBody().getAccessToken();
    }

    private LarkUserInfoRes getUserInfo(String accessToken, LarkConfig.AppConfig app) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.add("Authorization", "Bearer " + accessToken);

        HttpEntity<String> entity = new HttpEntity<>(headers);
        ResponseEntity<LarkUserInfoRes> userInfoRes =
                restTemplate.exchange(
                        app.getUserInfoUrl(), HttpMethod.GET, entity, LarkUserInfoRes.class);

        if (!userInfoRes.getStatusCode().is2xxSuccessful()
                || userInfoRes.getBody() == null
                || userInfoRes.getBody().getCode() != 0
                || userInfoRes.getBody().getData() == null) {
            log.warn("飞书授权或用户查询失败");
            throw new RuntimeException("飞书登录失败");
        }
        return userInfoRes.getBody();
    }
}
