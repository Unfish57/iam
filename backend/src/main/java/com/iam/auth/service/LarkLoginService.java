package com.iam.auth.service;

import com.iam.auth.req.LarkBindReq;
import com.iam.common.core.domain.ApiResponse;

import java.util.Map;

/**
 * @author unfish
 */
public interface LarkLoginService {

    ApiResponse<Map<String, Object>> login(String code, String appKey);

    ApiResponse<Map<String, Object>> bind(LarkBindReq req);
}
